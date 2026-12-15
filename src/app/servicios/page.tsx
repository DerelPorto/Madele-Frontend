'use client';

import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Button, Input, Tooltip, Modal, Form, InputNumber, Popconfirm, Tag } from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import {
  useServicios,
  useCreateServicio,
  useUpdateServicio,
  useDeleteServicio,
} from '@/services/clientMainService';
import { MadeleLoader } from '@/components/ui/MadeleLoader';
import { useToast } from '@/providers/ToastProvider';
import { formatDOP } from '@/lib/utils';
import { showErrorAlert } from '@/lib/swal';
import type { Servicio } from '@/types';
import { Wrench } from 'lucide-react';

function ServiciosContent() {
  const toast = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [servicioToEdit, setServicioToEdit] = useState<Servicio | null>(null);
  const [form] = Form.useForm();

  const { data, isLoading } = useServicios({
    limit: 100,
    activo: true,
  });

  const createMutation = useCreateServicio();
  const updateMutation = useUpdateServicio();
  const deleteMutation = useDeleteServicio();

  const filteredServicios = useMemo(() => {
    const list = data?.data || [];
    if (!searchTerm.trim()) return list;
    const term = searchTerm.toLowerCase();
    return list.filter(
      (s) =>
        s.nombre.toLowerCase().includes(term) ||
        (s.codigo && s.codigo.toLowerCase().includes(term)) ||
        (s.descripcion && s.descripcion.toLowerCase().includes(term)),
    );
  }, [data?.data, searchTerm]);

  const handleOpenCreate = () => {
    setServicioToEdit(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (servicio: Servicio) => {
    setServicioToEdit(servicio);
    form.setFieldsValue({
      codigo: servicio.codigo || '',
      nombre: servicio.nombre,
      precio: Number(servicio.precio) || 0,
      descripcion: servicio.descripcion || '',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (values: any) => {
    try {
      const payload = {
        codigo: values.codigo?.trim() || undefined,
        nombre: values.nombre.trim(),
        precio: Math.round(Number(values.precio) * 100) / 100,
        descripcion: values.descripcion?.trim() || undefined,
      };

      if (servicioToEdit) {
        await updateMutation.mutateAsync({
          id: servicioToEdit.id,
          data: payload,
        });
        toast.success(`Servicio "${payload.nombre}" actualizado exitosamente.`);
      } else {
        await createMutation.mutateAsync({
          ...payload,
          activo: true,
        });
        toast.success(`Servicio "${payload.nombre}" registrado en el catálogo.`);
      }

      setIsModalOpen(false);
      setServicioToEdit(null);
      form.resetFields();
    } catch (err: any) {
      await showErrorAlert(
        err,
        servicioToEdit ? 'No se pudo actualizar el servicio' : 'No se pudo crear el servicio',
      );
    }
  };

  const handleDelete = async (servicio: Servicio) => {
    try {
      await deleteMutation.mutateAsync(servicio.id);
      toast.success(`Servicio "${servicio.nombre}" eliminado del catálogo.`);
    } catch (err: any) {
      await showErrorAlert(err, 'No se pudo eliminar el servicio');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="w-full space-y-6"
    >
      {/* Top Header (Estilo idéntico a Directorio de Clientes) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#0066B3]/10 text-[#0066B3] text-[10px] font-bold uppercase tracking-wider mb-1">
            <Wrench className="w-3 h-3 text-[#0066B3]" />
            Catálogo Comercial
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Catálogo de Servicios
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Edita nombres, actualiza precios asignados o elimina servicios guardados en el sistema
          </p>
        </div>

        <Button
          type="primary"
          size="large"
          icon={<PlusOutlined />}
          onClick={handleOpenCreate}
          className="w-full sm:w-auto bg-[#0066B3] hover:bg-[#004E8A] font-bold shadow-lg shadow-[#0066B3]/25 flex items-center justify-center"
        >
          Registrar Servicio
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-panel p-3.5 border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1">
          <Input
            prefix={<SearchOutlined className="text-slate-400 mr-1" />}
            allowClear
            size="large"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre del servicio, descripción o código..."
            className="font-medium"
          />
        </div>
        <div className="text-xs text-slate-600 font-bold px-3.5 py-2 bg-slate-100 whitespace-nowrap text-center sm:text-left">
          {filteredServicios.length} {filteredServicios.length === 1 ? 'servicio' : 'servicios'}
        </div>
      </div>

      {/* Services Table (Bordes Rectangulares) */}
      <div className="bg-white border border-slate-200 shadow-sm overflow-hidden rounded-none">
        {isLoading ? (
          <div className="py-20">
            <MadeleLoader
              size="md"
              text="Cargando catálogo de servicios..."
              subtext="Consultando servicios y precios asignados"
            />
          </div>
        ) : filteredServicios.length === 0 ? (
          <div className="py-20 text-center text-slate-500 space-y-2">
            <Wrench className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No se encontraron servicios</p>
            <p className="text-xs text-slate-400">
              {searchTerm
                ? 'Intente con otro término de búsqueda'
                : 'Registre su primer servicio en el catálogo'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-left text-xs min-w-[850px]">
              <thead className="bg-slate-50/70 border-b border-slate-200/70 text-slate-500 font-extrabold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4 w-[130px] whitespace-nowrap">Código</th>
                  <th className="py-3 px-4 min-w-[260px]">Nombre del Servicio</th>
                  <th className="py-3 px-4 min-w-[220px]">Descripción / Alcance</th>
                  <th className="py-3 px-4 text-right w-[160px] whitespace-nowrap">
                    Precio Asignado
                  </th>
                  <th className="py-3 pl-4 pr-6 text-right w-[160px] whitespace-nowrap">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredServicios.map((srv) => (
                  <tr
                    key={srv.id}
                    className="hover:bg-sky-50/50 transition-colors group"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono font-bold">
                      {srv.codigo ? (
                        <Tag color="blue" className="font-mono font-bold m-0">
                          {srv.codigo}
                        </Tag>
                      ) : (
                        <span className="text-slate-400 text-[11px]">—</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 bg-sky-50 text-[#0066B3] flex items-center justify-center font-bold text-xs shrink-0 border border-sky-200">
                          <Wrench className="w-4 h-4" />
                        </div>
                        <span className="font-extrabold text-slate-900 group-hover:text-[#0066B3] transition-colors text-xs">
                          {srv.nombre}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-slate-600">
                      {srv.descripcion ? (
                        <span className="line-clamp-2 text-xs">{srv.descripcion}</span>
                      ) : (
                        <span className="text-slate-400 italic">Sin descripción adicional</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-black text-slate-900 whitespace-nowrap text-sm">
                      {formatDOP(srv.precio)}
                    </td>

                    <td className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <Tooltip title="Editar nombre o precio">
                          <Button
                            icon={<EditOutlined />}
                            onClick={() => handleOpenEdit(srv)}
                            className="font-bold text-[#0066B3] border-sky-200 hover:bg-sky-50"
                          >
                            Editar
                          </Button>
                        </Tooltip>

                        <Popconfirm
                          title="Eliminar servicio"
                          description="¿Estás seguro de que quieres eliminar este servicio del catálogo?"
                          okText="Sí, eliminar"
                          cancelText="Cancelar"
                          okButtonProps={{ danger: true, loading: deleteMutation.isPending }}
                          onConfirm={() => handleDelete(srv)}
                        >
                          <Tooltip title="Eliminar servicio">
                            <Button
                              danger
                              icon={<DeleteOutlined />}
                            />
                          </Tooltip>
                        </Popconfirm>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Crear / Editar Servicio */}
      <Modal
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          setServicioToEdit(null);
          form.resetFields();
        }}
        footer={null}
        width={600}
        destroyOnClose
        title={
          <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
            <Wrench className="w-4 h-4 text-[#0066B3]" />
            <span>
              {servicioToEdit ? 'Editar Servicio del Catálogo' : 'Registrar Nuevo Servicio'}
            </span>
          </div>
        }
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
          className="pt-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Form.Item
              label={<span className="text-xs font-bold text-slate-700">Código (Opcional)</span>}
              name="codigo"
            >
              <Input placeholder="Ej: SRV-001" size="large" className="font-mono font-bold" />
            </Form.Item>

            <Form.Item
              label={<span className="text-xs font-bold text-slate-700">Nombre del Servicio *</span>}
              name="nombre"
              rules={[{ required: true, message: 'Ingrese el nombre del servicio' }]}
              className="sm:col-span-2"
            >
              <Input
                placeholder="Ej: Servicio de iguala generador eléctrico"
                size="large"
                className="font-bold"
              />
            </Form.Item>
          </div>

          <Form.Item
            label={<span className="text-xs font-bold text-slate-700">Precio Asignado (RD$) *</span>}
            name="precio"
            rules={[{ required: true, message: 'Ingrese el precio del servicio' }]}
          >
            <InputNumber
              min={0}
              max={999999999.99}
              step={100}
              size="large"
              prefix="RD$"
              style={{ width: '100%' }}
              placeholder="0.00"
              formatter={(val) => `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(val: any) => {
                const cleaned = String(val)?.replace(/RD\$\s?|\$\s?|(,*)/g, '') || '0';
                const num = parseFloat(cleaned);
                if (isNaN(num)) return 0;
                return num > 999999999.99 ? 999999999.99 : num;
              }}
              className="font-mono font-bold"
            />
          </Form.Item>

          <Form.Item
            label={<span className="text-xs font-bold text-slate-700">Descripción / Alcance</span>}
            name="descripcion"
          >
            <Input.TextArea
              rows={3}
              placeholder="Detalle opcional del servicio o alcance técnico..."
              className="text-xs"
            />
          </Form.Item>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <Button
              onClick={() => {
                setIsModalOpen(false);
                setServicioToEdit(null);
              }}
            >
              Cancelar
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={createMutation.isPending || updateMutation.isPending}
              className="bg-[#0066B3] hover:bg-[#004E8A] font-bold"
            >
              {servicioToEdit ? 'Guardar Cambios' : 'Guardar Servicio'}
            </Button>
          </div>
        </Form>
      </Modal>
    </motion.div>
  );
}

export default function ServiciosPage() {
  return (
    <React.Suspense
      fallback={<div className="p-8 text-center text-slate-500">Cargando catálogo de servicios...</div>}
    >
      <ServiciosContent />
    </React.Suspense>
  );
}
