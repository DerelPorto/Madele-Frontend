'use client';

import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Input, Tooltip, Popconfirm } from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { api } from '@/lib/api';
import { ClienteModal } from '@/components/clientes/ClienteModal';
import { EstadoCuentaDrawer } from '@/components/clientes/EstadoCuentaDrawer';
import { CobroModal } from '@/components/documentos/CobroModal';
import { MadeleLoader } from '@/components/ui/MadeleLoader';
import { useToast } from '@/providers/ToastProvider';
import { showErrorAlert } from '@/lib/swal';
import type { Cliente, Factura } from '@/lib/types';
import {
  Users,
  Building,
  User,
  Phone,
  Mail,
  FileSpreadsheet,
} from 'lucide-react';

function ClientesContent() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [clienteToEdit, setClienteToEdit] = useState<Cliente | null>(null);
  const [selectedClienteForEstado, setSelectedClienteForEstado] = useState<Cliente | null>(null);
  const [facturaToCobrar, setFacturaToCobrar] = useState<Factura | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['clientes', { activo: true }],
    queryFn: () => api.getClientes({ limit: 100, activo: true }),
  });

  const handleDeleteCliente = async (cliente: Cliente) => {
    try {
      setDeletingId(cliente.id);
      await api.deleteCliente(cliente.id);
      toast.success(`Cliente "${cliente.nombre_razon_social}" eliminado del directorio.`);
      queryClient.invalidateQueries({ queryKey: ['clientes'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
    } catch (err: any) {
      await showErrorAlert(err, 'No se puede eliminar el cliente');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredClientes = useMemo(() => {
    if (!data?.data) return [];
    if (!searchTerm.trim()) return data.data;
    const term = searchTerm.toLowerCase();
    return data.data.filter(
      (c) =>
        c.nombre_razon_social.toLowerCase().includes(term) ||
        (c.persona_contacto && c.persona_contacto.toLowerCase().includes(term)) ||
        (c.documento_identidad && c.documento_identidad.toLowerCase().includes(term)) ||
        c.codigo_cliente.toLowerCase().includes(term),
    );
  }, [data?.data, searchTerm]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="w-full space-y-6"
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0066B3]/10 text-[#0066B3] text-[10px] font-bold uppercase tracking-wider mb-1">
            <Users className="w-3 h-3 text-[#0066B3]" />
            Directorio Comercial
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Clientes y Balances
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Consulta rápida de condominios, empresas, administradores y estados de cuenta en tiempo real
          </p>
        </div>

        <Button
          type="primary"
          size="large"
          icon={<PlusOutlined />}
          onClick={() => {
            setClienteToEdit(null);
            setIsModalOpen(true);
          }}
          className="w-full sm:w-auto bg-[#0066B3] hover:bg-[#004E8A] font-bold rounded-2xl shadow-lg shadow-[#0066B3]/25 flex items-center justify-center"
        >
          Registrar Cliente
        </Button>
      </div>

      {/* Filter and Search Bar with Ant Design Input */}
      <div className="glass-panel p-3.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1">
          <Input
            prefix={<SearchOutlined className="text-slate-400 mr-1" />}
            allowClear
            size="large"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por edificio, empresa, persona de contacto, RNC o código..."
            className="font-medium"
          />
        </div>
        <div className="text-xs text-slate-600 font-bold px-3.5 py-2 bg-slate-100 rounded-xl whitespace-nowrap text-center sm:text-left">
          {filteredClientes.length} {filteredClientes.length === 1 ? 'cliente' : 'clientes'}
        </div>
      </div>

      {/* Clients Table (Bordes Rectangulares) */}
      <div className="bg-white border border-slate-200 shadow-sm overflow-hidden rounded-none">
        {isLoading ? (
          <div className="py-20">
            <MadeleLoader
              size="md"
              text="Cargando directorio de clientes..."
              subtext="Consultando balances y cuentas comerciales"
            />
          </div>
        ) : filteredClientes.length === 0 ? (
          <div className="py-20 text-center text-slate-500 space-y-2">
            <Users className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No se encontraron clientes</p>
            <p className="text-xs text-slate-400">
              {searchTerm ? 'Intente con otro término de búsqueda' : 'Registre su primer cliente'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-left text-xs min-w-[950px]">
              <thead className="bg-slate-50/70 border-b border-slate-200/70 text-slate-500 font-extrabold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4 min-w-[240px]">Código / Cliente</th>
                  <th className="py-3 px-4 min-w-[180px]">Persona de Contacto</th>
                  <th className="py-3 px-4 w-[140px] whitespace-nowrap">RNC / Cédula</th>
                  <th className="py-3 px-4 min-w-[200px]">Teléfono & Ubicación</th>
                  <th className="py-3 pl-4 pr-6 text-right w-[150px] whitespace-nowrap">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredClientes.map((cliente) => (
                  <tr
                    key={cliente.id}
                    className="hover:bg-sky-50/50 transition-colors group cursor-pointer"
                    onClick={() => setSelectedClienteForEstado(cliente)}
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-sky-100 to-sky-50 text-[#0066B3] flex items-center justify-center font-bold text-xs shrink-0 border border-sky-200 group-hover:scale-105 transition-transform shadow-xs">
                          <Building className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-extrabold text-slate-900 group-hover:text-[#0066B3] transition-colors text-xs line-clamp-1">
                            {cliente.nombre_razon_social}
                          </div>
                          <span className="font-mono text-[10px] text-slate-400 font-bold">
                            {cliente.codigo_cliente}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      {cliente.persona_contacto ? (
                        <div className="flex items-center gap-1 text-slate-800 font-bold line-clamp-1">
                          <User className="w-3.5 h-3.5 text-[#0066B3] shrink-0" />
                          <span className="truncate">{cliente.persona_contacto}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">No especificado</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {cliente.documento_identidad ? (
                        <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                          {cliente.documento_identidad}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Consumidor Final</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-slate-600 space-y-0.5">
                      {cliente.telefono && (
                        <div className="flex items-center gap-1 font-medium text-[11px]">
                          <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{cliente.telefono}</span>
                        </div>
                      )}
                      {cliente.direccion && (
                        <p className="text-[10px] text-slate-400 max-w-[240px] truncate">
                          {cliente.direccion}
                        </p>
                      )}
                    </td>

                    <td
                      className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          icon={<FileSpreadsheet className="w-3.5 h-3.5" />}
                          onClick={() => setSelectedClienteForEstado(cliente)}
                          className="font-bold text-[#0066B3] border-sky-200 hover:bg-sky-50 flex items-center gap-1"
                        >
                          Estado de Cuenta
                        </Button>

                        <Popconfirm
                          title="Eliminar datos del cliente"
                          description="¿Estás seguro de que quieres eliminar los datos de este cliente?"
                          okText="Sí, eliminar"
                          cancelText="Cancelar"
                          okButtonProps={{
                            danger: true,
                            loading: deletingId === cliente.id,
                          }}
                          onConfirm={() => handleDeleteCliente(cliente)}
                        >
                          <Tooltip title="Eliminar cliente">
                            <Button
                              danger
                              icon={<DeleteOutlined />}
                              loading={deletingId === cliente.id}
                            />
                          </Tooltip>
                        </Popconfirm>

                        <Tooltip title="Editar cliente">
                          <Button
                            icon={<EditOutlined />}
                            onClick={() => {
                              setClienteToEdit(cliente);
                              setIsModalOpen(true);
                            }}
                          />
                        </Tooltip>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals & Drawers */}
      <ClienteModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        clienteToEdit={clienteToEdit}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['clientes'] });
        }}
      />

      <EstadoCuentaDrawer
        cliente={selectedClienteForEstado}
        isOpen={!!selectedClienteForEstado}
        onClose={() => setSelectedClienteForEstado(null)}
        onCobrarFactura={(factura) => {
          setFacturaToCobrar(factura);
        }}
      />

      {facturaToCobrar && (
        <CobroModal
          factura={facturaToCobrar}
          isOpen={!!facturaToCobrar}
          onClose={() => setFacturaToCobrar(null)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['clientes'] });
            queryClient.invalidateQueries({ queryKey: ['estado-cuenta'] });
            queryClient.invalidateQueries({ queryKey: ['facturas'] });
          }}
        />
      )}
    </motion.div>
  );
}

export default function ClientesPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-slate-500">Cargando directorio de clientes...</div>}>
      <ClientesContent />
    </React.Suspense>
  );
}
