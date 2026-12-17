export interface StatusDef {
  label: string;
  color: string;
}

export const STORE_STATUS: Record<number, StatusDef> = {
  1: { label: 'Creada',               color: 'default'  },
  2: { label: 'Pagada',               color: 'blue'     },
  3: { label: 'En preparación',       color: 'cyan'     },
  4: { label: 'Lista p/ recoger',     color: 'geekblue' },
  5: { label: 'Completada',           color: 'green'    },
  6: { label: 'Cancelada',            color: 'red'      },
  7: { label: 'Canc. por tienda',     color: 'volcano'  },
};

export const DELIVERY_STATUS: Record<number, StatusDef> = {
  1:  { label: 'Pendiente',           color: 'orange'   },
  2:  { label: 'Asignado',            color: 'blue'     },
  3:  { label: 'Recogido',            color: 'purple'   },
  4:  { label: 'En camino',           color: 'volcano'  },
  5:  { label: 'Llegó al cliente',    color: 'geekblue' },
  6:  { label: 'Entregado',           color: 'green'    },
  7:  { label: 'Entrega fallida',     color: 'red'      },
  8:  { label: 'Canc. repartidor',    color: 'magenta'  },
  9:  { label: 'Canc. por tienda',    color: 'red'      },
  10: { label: 'Cancelado',           color: 'red'      },
};

export const CONNECTION_STATUS: Record<number, StatusDef> = {
  0: { label: 'Offline',   color: 'default' },
  1: { label: 'Online',    color: 'green'   },
  2: { label: 'Ocupado',   color: 'orange'  },
};

export const ASSIGNMENT_STATUS: Record<number, StatusDef> = {
  0: { label: 'Creada',    color: 'blue'  },
  1: { label: 'Aceptada',  color: 'green' },
  2: { label: 'Cancelada', color: 'red'   },
};

export const TICKET_STATUS: Record<number, StatusDef> = {
  1: { label: 'Abierto',           color: 'red'     },
  2: { label: 'En progreso',       color: 'orange'  },
  3: { label: 'Esp. usuario',      color: 'gold'    },
  4: { label: 'Esp. soporte',      color: 'gold'    },
  5: { label: 'Resuelto',          color: 'green'   },
  6: { label: 'Cerrado',           color: 'default' },
  7: { label: 'Cancelado',         color: 'volcano' },
};

export const TICKET_PRIORITY: Record<number, StatusDef> = {
  1: { label: 'Baja',    color: 'default' },
  2: { label: 'Media',   color: 'blue'    },
  3: { label: 'Alta',    color: 'orange'  },
  4: { label: 'Urgente', color: 'red'     },
};

export const TICKET_CATEGORY: Record<number, string> = {
  1: 'Pedido',
  2: 'Pago',
  3: 'Entrega',
  4: 'Reembolso',
  5: 'Cuenta',
  6: 'Bug en app',
  7: 'Sugerencia',
  8: 'Otro',
};

export const TICKET_USER_TYPE: Record<number, string> = {
  1: 'Cliente',
  2: 'Repartidor',
  3: 'Comercio',
};

export const ACTIVE_STATUS: Record<number, StatusDef> = {
  0: { label: 'Inactivo', color: 'red'   },
  1: { label: 'Activo',   color: 'green' },
};

// Espejo de app/models/PartnerAuths.php (getStatusDropdownList).
// status_id de la cuenta: 10 habilitado (login permitido), 5 inhabilitado,
// 0 inactivo, 1 valor legado de un reactivate antiguo.
export const PARTNER_STATUS: Record<number, StatusDef> = {
  0:  { label: 'Inactivo',     color: 'default' },
  1:  { label: 'Habilitado',   color: 'green'   },
  5:  { label: 'Inhabilitado', color: 'red'     },
  10: { label: 'Habilitado',   color: 'green'   },
};

// Espejo de app/models/TaxesFees.php (getTypes/getDepartments/
// getContributionTypes/getClassifications/getAppliedOnList).
export const TAX_TYPE: Record<number, string> = {
  1: 'Tasa',
  2: 'Cuota',
  3: 'Exento',
};

export const TAX_DEPARTMENT: Record<number, string> = {
  1: 'Impuesto',
  2: 'Tarifa',
};

export const TAX_CONTRIBUTION_TYPE: Record<number, string> = {
  1: 'Federal',
  2: 'Estatal',
  3: 'Municipal',
};

export const TAX_CLASSIFICATION: Record<number, string> = {
  1: 'Traslado',
  2: 'Retención',
};

export const TAX_APPLIED_ON: Record<number, string> = {
  1: 'En tarifa cobrada',
  2: 'En tarifa publicada',
};
// ─── Caja (terminales / turnos / movimientos) ────────────────────────────────
export const CASH_TERMINAL_ACTIVE: Record<number, StatusDef> = {
  0: { label: 'Inactiva', color: 'default' },
  1: { label: 'Activa',   color: 'green'   },
};

export const SHIFT_STATUS: Record<number, StatusDef> = {
  0: { label: 'Cerrado', color: 'default' },
  1: { label: 'Abierto', color: 'green'   },
};

export const RESTART_FOLIO_EVERY: Record<number, StatusDef> = {
  1: { label: 'Mensual', color: 'blue'   },
  2: { label: 'Anual',   color: 'purple' },
};

export const CASH_MOVEMENT_TYPE: Record<number, StatusDef> = {
  4: { label: 'Ingreso', color: 'green' },
  3: { label: 'Egreso',  color: 'red'   },
};

export const OTHER_MOVEMENT_TYPE: Record<number, StatusDef> = {
  1: { label: 'Ingreso', color: 'green' },
  2: { label: 'Egreso',  color: 'red'   },
};

export function statusTag(map: Record<number, StatusDef>, value: number | null | undefined) {
  return map[value as number] ?? { label: value != null ? String(value) : '—', color: 'default' };
}
