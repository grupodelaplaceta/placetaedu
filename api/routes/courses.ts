import express from "express";
import { CourseModel } from "../models/Course.js";
import { StudentModel } from "../models/Student.js";

const router = express.Router();

// Estado de disponibilidad de un curso según fechas de inscripción y plazas.
function estadoCurso(course: any, inscritos: number, now = new Date()) {
  if (!course.enrollStart || !course.enrollEnd) return "abierta";
  const start = new Date(course.enrollStart).getTime();
  const end = new Date(course.enrollEnd).getTime();
  const t = now.getTime();
  if (t < start) return "proximamente";
  if (t > end) return "cerrada";
  if (inscritos >= (course.plazas || 0)) return "sin_plazas";
  return "abierta";
}

// Get all courses
router.get("/", async (req, res) => {
  try {
    const courses = await CourseModel.find().lean();
    const counts = courses.length
      ? await StudentModel.aggregate([
          { $match: { courseId: { $in: courses.map((c) => c.id) } } },
          { $group: { _id: "$courseId", total: { $sum: 1 } } },
        ])
      : [];
    const countMap = new Map(counts.map((r: any) => [r._id, r.total]));
    const enriquecidos = courses.map((c: any) => {
      const inscritos = countMap.get(c.id) || 0;
      return {
        ...c,
        inscritos,
        plazasLibres: Math.max(0, (c.plazas || 0) - inscritos),
        estado: estadoCurso(c, inscritos),
      };
    });
    res.json(enriquecidos);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to fetch courses", details: error.message });
  }
});

// Get a single course by ID
router.get("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const course = await CourseModel.findOne({ id } as any).lean();
    if (!course) return res.status(404).json({ error: "Course not found" });
    const inscritos = await StudentModel.countDocuments({ courseId: id });
    res.json({
      ...course,
      inscritos,
      plazasLibres: Math.max(0, (course.plazas || 0) - inscritos),
      estado: estadoCurso(course, inscritos),
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch course" });
  }
});

// Sincroniza el catálogo desde el RSP (fuente de verdad de los cursos).
router.post("/sync-from-rsp", async (req, res) => {
  try {
    const RSP_URL = process.env.EDU_RSP_URL || 'https://rsp.laplaceta.org';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const r = await fetch(`${RSP_URL}/publico/edu/cursos`, { signal: controller.signal });
    clearTimeout(timeout);
    if (!r.ok) return res.status(502).json({ error: 'rsp_no_disponible' });
    const rspCourses = await r.json();
    if (!Array.isArray(rspCourses)) return res.status(502).json({ error: 'respuesta_invalida' });

    let creados = 0;
    let actualizados = 0;
    for (const rc of rspCourses) {
      const payload = {
        title: String(rc.titulo || ''),
        desc: String(rc.descripcion || ''),
        duration: String(rc.duracion || '—'),
        level: 'Todos',
        institution: 'La Placeta EDU',
        plazas: Number(rc.plazas || 0),
        emoji: String(rc.emoji || '📚'),
        cat: String(rc.categoria || 'tech'),
        catLabel: String(rc.categoriaLabel || 'Tecnología'),
        enrollStart: rc.fechaInicio || undefined,
        enrollEnd: rc.fechaFin || undefined,
        requirements: Array.isArray(rc.requisitos) ? rc.requisitos : [],
        isHidden: rc.activo === false,
        rspId: String(rc.id || ''),
      };
      const existing = await CourseModel.findOne({ rspId: rc.id } as any);
      if (existing) {
        await CourseModel.updateOne({ rspId: rc.id } as any, payload);
        actualizados++;
      } else {
        const maxCourse = await CourseModel.findOne().sort('-id').exec();
        const nextId = maxCourse ? maxCourse.id + 1 : 1;
        await CourseModel.create({ id: nextId, ...payload });
        creados++;
      }
    }
    res.json({ ok: true, creados, actualizados, total: rspCourses.length });
  } catch (e: any) {
    res.status(500).json({ error: 'sync_error', details: e.message });
  }
});

// Create a new course (Admin only)
router.post("/", async (req, res) => {
  const { 
    title, desc, duration, level, institution, plazas, 
    enrollStart, enrollEnd, emoji, cat, catLabel,
    provider, callNumber, courseStart, courseEnd,
    learningPoints, requirements, fullDesc, diasDisponibles
  } = req.body;
  
  if (!title || !desc || !duration || !level || !institution || !plazas) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  try {
    const maxCourse = await CourseModel.findOne().sort('-id').exec();
    const nextId = maxCourse ? maxCourse.id + 1 : 1;

    const newCourse = new CourseModel({
      id: nextId,
      title,
      desc,
      duration,
      level,
      institution,
      plazas,
      isHidden: false,
      enrollStart,
      enrollEnd,
      emoji: emoji || '💻',
      cat: cat || 'tech',
      catLabel: catLabel || 'Tecnología',
      provider,
      callNumber,
      courseStart,
      courseEnd,
      learningPoints,
      requirements,
      fullDesc,
      diasDisponibles
    });

    await newCourse.save();
    res.status(201).json(newCourse);
  } catch (error) {
    res.status(500).json({ error: "Failed to create course" });
  }
});

// Update a course
router.patch("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const updates = req.body;
  
  try {
    const course = await CourseModel.findOne({ id } as any);
    if (!course) return res.status(404).json({ error: "Course not found" });

    // Update allowed fields
    const allowedFields = ['title', 'desc', 'duration', 'level', 'institution', 'plazas', 'enrollStart', 'enrollEnd', 'emoji', 'cat', 'catLabel', 'provider', 'callNumber', 'courseStart', 'courseEnd', 'syllabusUrl', 'badgeUrl', 'learningPoints', 'requirements', 'fullDesc', 'diasDisponibles'];
    
    for (const key of Object.keys(updates)) {
      if (allowedFields.includes(key)) {
        course[key] = updates[key];
      }
    }

    await course.save();
    res.json(course);
  } catch (error) {
    res.status(500).json({ error: "Failed to update course" });
  }
});

// Toggle visibility of a course
router.patch("/:id/toggle", async (req, res) => {
  const id = parseInt(req.params.id);
  
  try {
    const course = await CourseModel.findOne({ id } as any);
    if (course) {
      course.isHidden = !course.isHidden;
      await course.save();
      res.json(course);
    } else {
      res.status(404).json({ error: "Course not found" });
    }
  } catch (error) {
    res.status(500).json({ error: "Failed to toggle course visibility" });
  }
});

import { NotificationModel } from "../models/Notification.js";

// Subscribe to course notifications
router.post("/:id/notify", async (req, res) => {
  const id = parseInt(req.params.id);
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: "Email required" });
  try {
    const exists = await NotificationModel.findOne({ courseId: id, email });
    if (!exists) {
      await NotificationModel.create({ courseId: id, email });
    }
    res.json({ success: true });
  } catch(error) {
    res.status(500).json({ error: "Failed to subscribe" });
  }
});

// Get subscribers for a course
router.get("/:id/notifications", async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const notifications = await NotificationModel.find({ courseId: id }).lean();
    res.json(notifications);
  } catch(error) {
    res.status(500).json({ error: "Failed to fetch" });
  }
});

export default router;
