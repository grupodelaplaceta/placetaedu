
import React from 'react';
import { Clock, GraduationCap, Users, Info } from 'lucide-react';
import { cn } from '../lib/utils';
import CountdownTimer from './CountdownTimer';
import { Link } from 'react-router-dom';

export interface Course {
  id: number;
  emoji: string;
  cat: string;
  catLabel: string;
  title: string;
  desc: string;
  duration: string;
  level: string;
  institution: string;
  plazas: number;
  isHidden?: boolean;
  enrollStart?: string;
  enrollEnd?: string;
  provider?: string;
  learningPoints?: string[];
  requirements?: string[];
  fullDesc?: string;
  callNumber?: string;
  courseStart?: string;
  courseEnd?: string;
  diasDisponibles?: string[];
  syllabusUrl?: string;
  badgeUrl?: string;
  inscritos?: number;
  plazasLibres?: number;
  estado?: 'abierta' | 'proximamente' | 'sin_plazas' | 'cerrada';
}

interface Props {
  course: Course;
  onEnroll: (course: Course) => void;
  key?: React.Key;
}

export default function CourseCard({ course, onEnroll }: Props) {
  const catStyles: Record<string, string> = {
    tech: 'bg-[#eaf5f8] text-[#3f8fa3] border-[#d3e9ef]',        // azul #73b5c5
    data: 'bg-[#f1eafb] text-[#6321a5] border-[#e2d4f5]',        // púrpura #6321a5
    business: 'bg-[#faf3e2] text-[#b9973f] border-[#f0e2c0]',    // dorado #debd6b
    design: 'bg-[#fdecef] text-[#de193a] border-[#f8d5dc]',      // rojo #de193a
    idiomas: 'bg-[#efe6fb] text-[#733aad] border-[#dfcdf2]',     // púrpura #733aad
  };

  const isEnrollActive = React.useMemo(() => {
    if (!course.enrollStart || !course.enrollEnd) return true; // Default to active if dates missing
    const now = new Date().getTime();
    return now >= new Date(course.enrollStart).getTime() && now <= new Date(course.enrollEnd).getTime();
  }, [course]);

  const estado = course.estado || (isEnrollActive ? 'abierta' : 'cerrada');
  const estadoInfo: Record<string, { label: string; cls: string }> = {
    abierta: { label: 'Abierta', cls: 'bg-green-50 text-green-700 border-green-200' },
    proximamente: { label: 'Próximamente', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    sin_plazas: { label: 'Sin plazas', cls: 'bg-red-50 text-red-600 border-red-200' },
    cerrada: { label: 'Cerrada', cls: 'bg-slate-100 text-slate-500 border-slate-200' },
  };
  const info = estadoInfo[estado] || estadoInfo.abierta;
  const puedeSolicitar = estado === 'abierta';
  const botonLabel = estado === 'abierta' ? 'Solicitar' : estado === 'sin_plazas' ? 'Sin plazas' : estado === 'proximamente' ? 'Próximamente' : 'Cerrada';

  return (
    <div className="bg-white rounded-2xl overflow-hidden flex flex-col h-full transition-all group border border-slate-200 shadow-sm hover:shadow-lg">
      <div className="p-5 pb-4 flex flex-col h-full">
        <div className="flex justify-between items-start mb-3">
          <span className="text-3xl">{course.emoji}</span>
          <div className="flex flex-col items-end gap-1">
            <span className={cn(
              "text-[9px] uppercase font-black tracking-widest px-2 py-0.5 rounded-lg border",
              catStyles[course.cat] || 'bg-slate-50'
            )}>
              {course.catLabel}
            </span>
            <span className={cn("text-[9px] uppercase font-black tracking-widest px-2 py-0.5 rounded-lg border", info.cls)}>
              {info.label}
            </span>
          </div>
        </div>
        {course.callNumber && (
          <div className="text-[8px] font-black text-slate-400 uppercase tracking-[0.15em] mb-1">
            Convocatoria {course.callNumber}
          </div>
        )}
        <h3 className="text-base font-black text-slate-900 leading-tight mb-2 group-hover:text-primary transition-colors">
          {course.title}
        </h3>
        <p className="text-xs text-slate-500 line-clamp-2 mb-4 leading-relaxed font-medium">
          {course.desc}
        </p>

        {course.enrollStart && course.enrollEnd && (
          <div className="mb-4 -mx-1">
            <CountdownTimer startDate={course.enrollStart} endDate={course.enrollEnd} compact />
          </div>
        )}
        
        <div className="flex flex-wrap gap-3 text-[11px] font-bold text-slate-400 mt-auto">
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" /> {course.duration}
          </div>
          <div className="flex items-center gap-1">
            <GraduationCap className="w-3 h-3" /> {course.institution}
          </div>
        </div>
      </div>
      
      <div className="mt-auto border-t border-slate-100 p-4 bg-slate-50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
            {course.level}
          </span>
          <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500" title={`${course.inscritos ?? 0} inscritos de ${course.plazas} plazas`}>
             <Users className="w-3 h-3" /> {course.plazasLibres != null ? course.plazasLibres : course.plazas} libres
          </div>
          <Link 
            to={`/cursos/${course.id}`}
            className="flex items-center gap-1 text-[10px] font-bold text-primary hover:underline ml-2"
          >
            <Info className="w-3 h-3" /> Detalles
          </Link>
        </div>
        <button 
          onClick={() => onEnroll(course)}
          disabled={!puedeSolicitar}
          className={cn(
            "text-xs font-black px-4 py-2 rounded-xl transition-all shadow-sm border",
            puedeSolicitar
              ? "text-slate-900 bg-white border-slate-200 hover:bg-primary hover:text-white hover:border-primary"
              : "text-slate-400 bg-slate-100 border-slate-200 cursor-not-allowed"
          )}
        >
          {botonLabel}
        </button>
      </div>
    </div>
  );
}
