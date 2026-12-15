import { NextRequest, NextResponse } from 'next/server';
import { mainService } from '@/services/mainService';
import { handleRouteError } from '@/lib/apiRouteUtils';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const anioParam = searchParams.get('anio');
    const anio = anioParam ? Number(anioParam) : undefined;
    const cliente_id = searchParams.get('cliente_id') || undefined;
    const tipoParam = searchParams.get('tipo_documento');
    const tipo_documento =
      tipoParam === 'FISCAL' || tipoParam === 'PROFORMA' || tipoParam === 'TODOS'
        ? tipoParam
        : undefined;

    const result = await mainService.dashboard.getResumenEconomico({
      anio,
      cliente_id,
      tipo_documento,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
