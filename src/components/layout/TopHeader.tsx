'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Tooltip } from 'antd';
import { useDatosEmpresa } from '@/services/clientMainService';
import { useDemoAccess } from '@/providers/DemoAccessProvider';
import { useSidebar } from '@/providers/SidebarProvider';
import { Menu, Lock } from 'lucide-react';

const routeTitles: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'Facturas por Cobrar',
    subtitle: 'Control de cuentas pendientes ordenadas por antigüedad',
  },
  '/documentos': {
    title: 'Cotizaciones y Facturas',
    subtitle: 'Gestión integral de documentos comerciales, proformas y comprobantes fiscales',
  },
  '/documentos/nuevo': {
    title: 'Nuevo Documento',
    subtitle: 'Emisión de cotización, factura proforma o comprobante fiscal DGII',
  },
  '/cobros': {
    title: 'Cobros y Registros Económicos',
    subtitle: 'Dashboard económico, resúmenes mensuales y anuales, y recibos de cobro',
  },
  '/clientes': {
    title: 'Directorio de Clientes',
    subtitle: 'Gestión de cartera, condiciones fiscales y estados de cuenta',
  },
  '/servicios': {
    title: 'Catálogo de Servicios',
    subtitle: 'Administración de servicios guardados, nombres y precios asignados',
  },
  '/secuencias-ncf': {
    title: 'Secuencias NCF y Lotes e-CF',
    subtitle: 'Control de rangos y lotes de comprobantes fiscales autorizados DGII',
  },
};

export function TopHeader() {
  const pathname = usePathname();
  const { lock, user } = useDemoAccess();
  const { data: empresa } = useDatosEmpresa();
  const { isOpen, toggle } = useSidebar();

  // Resolve current page title based on pathname
  let pageInfo = routeTitles[pathname];
  if (!pageInfo) {
    if (pathname.startsWith('/documentos/')) {
      pageInfo = {
        title: 'Detalle de Documento',
        subtitle: 'Consulta, impresión y gestión de documento comercial',
      };
    } else {
      pageInfo = {
        title: 'Sistema ERP Comercial',
        subtitle: 'Manuel De Jesús Electroservicios SRL',
      };
    }
  }

  return (
    <header className="sticky top-0 z-30 w-full bg-slate-950/95 backdrop-blur-xl border-b border-slate-800/80 px-4 sm:px-6 py-3 flex items-center justify-between no-print shadow-md">
      {/* Left: Botón de Menú Lateral + Identidad y Título */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        {/* Botón para abrir / conmutar el Menú Lateral */}
        <button
          onClick={toggle}
          className={`flex items-center gap-2 px-3 py-1.5 border text-xs font-bold transition-all duration-200 active:scale-95 group shadow-sm ${
            isOpen
              ? 'bg-[#0066B3] text-white border-sky-400/40 shadow-md shadow-[#0066B3]/30'
              : 'bg-slate-900/90 text-slate-300 hover:text-white hover:bg-slate-800 border-slate-800 hover:border-sky-500/40'
          }`}
          title={isOpen ? 'Ocultar menú lateral' : 'Mostrar menú lateral'}
        >
          <Menu
            className={`w-4 h-4 transition-transform group-hover:scale-110 ${
              isOpen ? 'text-white' : 'text-sky-400'
            }`}
          />
        </button>

        <div className="hidden sm:block h-5 w-[1px] bg-slate-800/80" />

        {/* Identidad de marca y Título de la sección */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="shrink-0 flex items-center justify-center group-hover:scale-105 transition-transform">
            <Image
              src="/logo.png"
              alt="MADELES Logo"
              width={30}
              height={30}
              className="object-contain w-7.5 h-7.5"
              priority
            />
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-2 leading-none">
              <span className="font-extrabold text-xs text-white tracking-tight">
                {empresa?.nombre_corto || 'MADELES'}
              </span>
              <span className="text-[9px] text-slate-500">•</span>
              <h1 className="text-xs font-bold text-slate-200 tracking-tight">
                {pageInfo.title}
              </h1>
            </div>
            <p className="text-[10px] text-slate-400 font-medium truncate max-w-[260px] md:max-w-[420px] mt-0.5">
              {pageInfo.subtitle}
            </p>
          </div>
        </Link>
      </div>

      {/* Right: Usuario Activo & Bloquear Sesión (sin atajos ni resúmenes económicos) */}
      <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
        {user && (
          <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 bg-slate-900 border border-slate-800 text-xs">
            <div className="w-5 h-5 rounded-full bg-[#0066B3] flex items-center justify-center text-white text-[10px] font-bold">
              {user.nombre?.charAt(0).toUpperCase() || 'U'}
            </div>
            <span className="font-semibold text-slate-200 text-xs truncate max-w-[120px]">
              {user.nombre || user.username}
            </span>
            <span className="px-1.5 py-0.5 bg-sky-950 text-sky-400 border border-sky-800/60 text-[9px] font-black uppercase tracking-wider">
              {user.rol || 'ADMIN'}
            </span>
          </div>
        )}

        <Tooltip title="Bloquear / Cerrar Sesión">
          <button
            onClick={lock}
            aria-label="Cerrar sesión"
            className="px-2.5 py-1.5 bg-slate-900 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-900/50 transition-colors flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline text-[11px] font-bold">Salir</span>
          </button>
        </Tooltip>
      </div>
    </header>
  );
}
