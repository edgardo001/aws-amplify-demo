import { createAmplifyClient, isAmplifyConfigured } from './amplify';
import { listDemoProfiles, type SessionUser, type UserRole } from './auth';

export type CustomerStatus = 'lead' | 'active' | 'inactive';
export type DealStage = 'prospecting' | 'qualified' | 'proposal' | 'won' | 'lost';

export interface Customer {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  status: CustomerStatus;
  ownerId: string;
  ownerName: string;
  notes: string;
  dealValue: number;
  createdAt: string;
}

export interface Deal {
  id: string;
  customerId: string;
  customerName: string;
  company: string;
  title: string;
  value: number;
  stage: DealStage;
  ownerId: string;
  ownerName: string;
  createdAt: string;
}

export interface TeamMemberSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  customerCount: number;
  activeCount: number;
  pipelineValue: number;
}

export interface DashboardMetrics {
  totalCustomers: number;
  activeCustomers: number;
  leadsCount: number;
  inactiveCount: number;
  pipelineValue: number;
  wonDealsValue: number;
  openDealsCount: number;
  stageBreakdown: Record<DealStage, { count: number; value: number }>;
}

const customersStore: Customer[] = [
  {
    id: 'cust-101',
    name: 'Valentina Soto',
    company: 'Andes Cloud SpA',
    email: 'vsoto@andescloud.cl',
    phone: '+56 9 8412 3301',
    status: 'active',
    ownerId: 'usr-agent-01',
    ownerName: 'Matías Rojas',
    notes: 'Contrato anual renovado. Interesada en módulo de analítica.',
    dealValue: 18500,
    createdAt: '2026-11-18',
  },
  {
    id: 'cust-102',
    name: 'Rodrigo Paredes',
    company: 'Fintech Austral',
    email: 'rparedes@fintechaustral.com',
    phone: '+56 9 7721 9044',
    status: 'lead',
    ownerId: 'usr-agent-01',
    ownerName: 'Matías Rojas',
    notes: 'Solicitó demo técnica para equipo de 25 personas.',
    dealValue: 12000,
    createdAt: '2026-12-02',
  },
  {
    id: 'cust-103',
    name: 'Fernanda Lagos',
    company: 'Logística Pacífico',
    email: 'flagos@logisticapacifico.cl',
    phone: '+56 9 6300 1188',
    status: 'active',
    ownerId: 'usr-admin-01',
    ownerName: 'Carolina Méndez',
    notes: 'Cuenta estratégica. Reunión trimestral agendada.',
    dealValue: 34000,
    createdAt: '2026-10-25',
  },
  {
    id: 'cust-104',
    name: 'Tomás Herrera',
    company: 'Retail Norte',
    email: 'therrera@retailnorte.cl',
    phone: '+56 9 5199 4420',
    status: 'inactive',
    ownerId: 'usr-admin-01',
    ownerName: 'Carolina Méndez',
    notes: 'Pausado hasta Q1 2027 por reestructuración interna.',
    dealValue: 7500,
    createdAt: '2026-09-14',
  },
  {
    id: 'cust-105',
    name: 'Sebastián Mora',
    company: 'Energía Cordillera S.A.',
    email: 'smora@energiacordillera.cl',
    phone: '+56 9 9104 2210',
    status: 'active',
    ownerId: 'usr-agent-02',
    ownerName: 'Camila Fuentes',
    notes: 'Implementación multi-sucursal aprobada por directorio.',
    dealValue: 26800,
    createdAt: '2026-11-29',
  },
  {
    id: 'cust-106',
    name: 'Daniela Vidal',
    company: 'BioSalud Digital',
    email: 'dvidal@biosalud.cl',
    phone: '+56 9 7408 5592',
    status: 'lead',
    ownerId: 'usr-agent-02',
    ownerName: 'Camila Fuentes',
    notes: 'Evaluando integración SSO con Better Auth.',
    dealValue: 15400,
    createdAt: '2026-12-08',
  },
];

const dealsStore: Deal[] = [
  {
    id: 'deal-201',
    customerId: 'cust-101',
    customerName: 'Valentina Soto',
    company: 'Andes Cloud SpA',
    title: 'Expansión Licencias Analytics Q1',
    value: 18500,
    stage: 'won',
    ownerId: 'usr-agent-01',
    ownerName: 'Matías Rojas',
    createdAt: '2026-11-20',
  },
  {
    id: 'deal-202',
    customerId: 'cust-102',
    customerName: 'Rodrigo Paredes',
    company: 'Fintech Austral',
    title: 'Plan Enterprise 25 Agentes',
    value: 12000,
    stage: 'proposal',
    ownerId: 'usr-agent-01',
    ownerName: 'Matías Rojas',
    createdAt: '2026-12-03',
  },
  {
    id: 'deal-203',
    customerId: 'cust-103',
    customerName: 'Fernanda Lagos',
    company: 'Logística Pacífico',
    title: 'Suite Logística + API PostgREST',
    value: 34000,
    stage: 'won',
    ownerId: 'usr-admin-01',
    ownerName: 'Carolina Méndez',
    createdAt: '2026-10-28',
  },
  {
    id: 'deal-204',
    customerId: 'cust-105',
    customerName: 'Sebastián Mora',
    company: 'Energía Cordillera S.A.',
    title: 'Despliegue Multi-Región Amplify',
    value: 26800,
    stage: 'qualified',
    ownerId: 'usr-agent-02',
    ownerName: 'Camila Fuentes',
    createdAt: '2026-12-01',
  },
  {
    id: 'deal-205',
    customerId: 'cust-106',
    customerName: 'Daniela Vidal',
    company: 'BioSalud Digital',
    title: 'Piloto Telemedicina CRM',
    value: 15400,
    stage: 'prospecting',
    ownerId: 'usr-agent-02',
    ownerName: 'Camila Fuentes',
    createdAt: '2026-12-09',
  },
];

function mapCustomerRow(row: {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  status: CustomerStatus;
  deal_value: number;
  owner_id: string;
  owner_name: string;
  notes: string;
  created_at: string;
}): Customer {
  return {
    id: row.id,
    name: row.name,
    company: row.company,
    email: row.email,
    phone: row.phone || '',
    status: row.status,
    dealValue: Number(row.deal_value || 0),
    ownerId: row.owner_id,
    ownerName: row.owner_name || 'Sin asignar',
    notes: row.notes || '',
    createdAt: row.created_at.slice(0, 10),
  };
}

export async function listCustomersForUser(
  user: SessionUser,
  filters?: { query?: string; status?: string }
): Promise<Customer[]> {
  let rows: Customer[] = [];

  if (isAmplifyConfigured() && user.accessToken) {
    const client = createAmplifyClient(user.accessToken);
    let query = client
      .from('crm_customers')
      .select('*')
      .order('created_at', { ascending: false });

    if (user.role !== 'admin') {
      query = query.eq('owner_id', user.id);
    }

    const { data } = await query;
    rows = (data ?? []).map(mapCustomerRow);
  } else {
    rows = user.role === 'admin'
      ? [...customersStore]
      : customersStore.filter((c) => c.ownerId === user.id);
  }

  const q = filters?.query?.trim().toLowerCase() || '';
  const status = filters?.status?.trim().toLowerCase() || '';

  return rows.filter((c) => {
    const matchesStatus = !status || status === 'all' || c.status === status;
    const matchesQuery =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.company.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });
}

export async function addCustomer(
  input: Omit<Customer, 'id' | 'createdAt' | 'ownerId' | 'ownerName'>,
  user: SessionUser,
  assignedOwnerId?: string
): Promise<Customer> {
  let ownerId = user.id;
  let ownerName = user.name;

  if (user.role === 'admin' && assignedOwnerId) {
    const profiles = await listAllProfiles(user);
    const matched = profiles.find((p) => p.id === assignedOwnerId);
    if (matched) {
      ownerId = matched.id;
      ownerName = matched.name;
    }
  }

  if (isAmplifyConfigured() && user.accessToken) {
    const client = createAmplifyClient(user.accessToken);
    const { data, error } = await client
      .from('crm_customers')
      .insert({
        name: input.name,
        company: input.company,
        email: input.email,
        phone: input.phone,
        status: input.status,
        deal_value: input.dealValue,
        owner_id: ownerId,
        owner_name: ownerName,
        notes: input.notes,
      })
      .select()
      .single();

    if (!error && data) {
      return mapCustomerRow(data);
    }
  }

  const newCustomer: Customer = {
    ...input,
    id: `cust-${Date.now().toString().slice(-5)}`,
    ownerId,
    ownerName,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  customersStore.unshift(newCustomer);
  return newCustomer;
}

export async function updateCustomer(
  id: string,
  patch: {
    status: CustomerStatus;
    dealValue: number;
    phone: string;
    notes: string;
    ownerId?: string;
  },
  user: SessionUser
): Promise<boolean> {
  let resolvedOwner: { id: string; name: string } | null = null;
  if (user.role === 'admin' && patch.ownerId) {
    const profiles = await listAllProfiles(user);
    const target = profiles.find((p) => p.id === patch.ownerId);
    if (target) {
      resolvedOwner = { id: target.id, name: target.name };
    }
  }

  if (isAmplifyConfigured() && user.accessToken) {
    const client = createAmplifyClient(user.accessToken);
    let query = client
      .from('crm_customers')
      .update({
        status: patch.status,
        deal_value: patch.dealValue,
        phone: patch.phone,
        notes: patch.notes,
        updated_at: new Date().toISOString(),
        ...(resolvedOwner
          ? { owner_id: resolvedOwner.id, owner_name: resolvedOwner.name }
          : {}),
      })
      .eq('id', id);

    if (user.role !== 'admin') {
      query = query.eq('owner_id', user.id);
    }

    const { error } = await query;
    return !error;
  }

  const target = customersStore.find((c) => c.id === id);
  if (!target) return false;
  if (user.role !== 'admin' && target.ownerId !== user.id) return false;

  target.status = patch.status;
  target.dealValue = Number.isFinite(patch.dealValue) ? patch.dealValue : target.dealValue;
  target.phone = patch.phone;
  target.notes = patch.notes;
  if (resolvedOwner) {
    target.ownerId = resolvedOwner.id;
    target.ownerName = resolvedOwner.name;
  }
  return true;
}

export async function deleteCustomer(id: string, user: SessionUser): Promise<boolean> {
  if (isAmplifyConfigured() && user.accessToken) {
    const client = createAmplifyClient(user.accessToken);
    let query = client.from('crm_customers').delete().eq('id', id);
    if (user.role !== 'admin') {
      query = query.eq('owner_id', user.id);
    }
    const { error } = await query;
    return !error;
  }

  const idx = customersStore.findIndex((c) => c.id === id);
  if (idx === -1) return false;
  if (user.role !== 'admin' && customersStore[idx].ownerId !== user.id) {
    return false;
  }
  customersStore.splice(idx, 1);

  for (let i = dealsStore.length - 1; i >= 0; i--) {
    if (dealsStore[i].customerId === id) {
      dealsStore.splice(i, 1);
    }
  }
  return true;
}

export async function listDealsForUser(user: SessionUser): Promise<Deal[]> {
  if (isAmplifyConfigured() && user.accessToken) {
    const client = createAmplifyClient(user.accessToken);
    const customers = await listCustomersForUser(user);
    const customerMap = new Map(customers.map((c) => [c.id, c]));

    let query = client
      .from('crm_deals')
      .select('*')
      .order('created_at', { ascending: false });

    if (user.role !== 'admin') {
      query = query.eq('owner_id', user.id);
    }

    const { data } = await query;
    return (data ?? []).map((row) => {
      const cust = customerMap.get(row.customer_id);
      return {
        id: row.id,
        customerId: row.customer_id,
        customerName: cust?.name ?? 'Cliente',
        company: cust?.company ?? '',
        title: row.title,
        value: Number(row.value || 0),
        stage: row.stage,
        ownerId: row.owner_id,
        ownerName: row.owner_name || cust?.ownerName || 'Sin asignar',
        createdAt: row.created_at.slice(0, 10),
      };
    });
  }

  return user.role === 'admin'
    ? [...dealsStore]
    : dealsStore.filter((d) => d.ownerId === user.id);
}

export async function addDeal(
  input: { customerId: string; title: string; value: number; stage: DealStage },
  user: SessionUser
): Promise<Deal | null> {
  const visibleCustomers = await listCustomersForUser(user);
  const customer = visibleCustomers.find((c) => c.id === input.customerId);
  if (!customer) return null;

  if (isAmplifyConfigured() && user.accessToken) {
    const client = createAmplifyClient(user.accessToken);
    const { data, error } = await client
      .from('crm_deals')
      .insert({
        customer_id: customer.id,
        title: input.title,
        value: input.value,
        stage: input.stage,
        owner_id: customer.ownerId,
        owner_name: customer.ownerName,
      })
      .select()
      .single();

    if (!error && data) {
      return {
        id: data.id,
        customerId: data.customer_id,
        customerName: customer.name,
        company: customer.company,
        title: data.title,
        value: Number(data.value || 0),
        stage: data.stage,
        ownerId: data.owner_id,
        ownerName: data.owner_name || customer.ownerName,
        createdAt: data.created_at.slice(0, 10),
      };
    }
    return null;
  }

  const newDeal: Deal = {
    id: `deal-${Date.now().toString().slice(-5)}`,
    customerId: customer.id,
    customerName: customer.name,
    company: customer.company,
    title: input.title,
    value: input.value,
    stage: input.stage,
    ownerId: customer.ownerId,
    ownerName: customer.ownerName,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  dealsStore.unshift(newDeal);
  return newDeal;
}

export async function updateDealStage(
  id: string,
  stage: DealStage,
  user: SessionUser
): Promise<boolean> {
  if (isAmplifyConfigured() && user.accessToken) {
    const client = createAmplifyClient(user.accessToken);
    let query = client.from('crm_deals').update({ stage }).eq('id', id);
    if (user.role !== 'admin') {
      query = query.eq('owner_id', user.id);
    }
    const { error } = await query;
    return !error;
  }

  const deal = dealsStore.find((d) => d.id === id);
  if (!deal) return false;
  if (user.role !== 'admin' && deal.ownerId !== user.id) return false;
  deal.stage = stage;
  return true;
}

export async function listAllProfiles(
  user: SessionUser
): Promise<Array<{ id: string; name: string; email: string; role: UserRole }>> {
  if (user.role !== 'admin') return [];

  if (isAmplifyConfigured() && user.accessToken) {
    const client = createAmplifyClient(user.accessToken);
    const { data } = await client
      .from('crm_profiles')
      .select('user_id, full_name, email, role')
      .order('role', { ascending: true });

    return (data ?? []).map((p) => ({
      id: p.user_id,
      name: p.full_name,
      email: p.email,
      role: p.role,
    }));
  }

  return listDemoProfiles();
}

export async function listTeamSummaries(user: SessionUser): Promise<TeamMemberSummary[]> {
  if (user.role !== 'admin') return [];

  const [profiles, allCustomers] = await Promise.all([
    listAllProfiles(user),
    listCustomersForUser(user),
  ]);

  return profiles.map((p) => {
    const owned = allCustomers.filter((c) => c.ownerId === p.id);
    return {
      id: p.id,
      name: p.name,
      email: p.email,
      role: p.role,
      customerCount: owned.length,
      activeCount: owned.filter((c) => c.status === 'active').length,
      pipelineValue: owned.reduce((acc, c) => acc + c.dealValue, 0),
    };
  });
}

export async function getDashboardMetrics(user: SessionUser): Promise<DashboardMetrics> {
  const [visibleCustomers, visibleDeals] = await Promise.all([
    listCustomersForUser(user),
    listDealsForUser(user),
  ]);

  const stageBreakdown: Record<DealStage, { count: number; value: number }> = {
    prospecting: { count: 0, value: 0 },
    qualified: { count: 0, value: 0 },
    proposal: { count: 0, value: 0 },
    won: { count: 0, value: 0 },
    lost: { count: 0, value: 0 },
  };

  for (const deal of visibleDeals) {
    stageBreakdown[deal.stage].count += 1;
    stageBreakdown[deal.stage].value += deal.value;
  }

  const pipelineValue = visibleCustomers.reduce((acc, c) => acc + c.dealValue, 0);
  const wonDealsValue = stageBreakdown.won.value;
  const openDealsCount =
    stageBreakdown.prospecting.count +
    stageBreakdown.qualified.count +
    stageBreakdown.proposal.count;

  return {
    totalCustomers: visibleCustomers.length,
    activeCustomers: visibleCustomers.filter((c) => c.status === 'active').length,
    leadsCount: visibleCustomers.filter((c) => c.status === 'lead').length,
    inactiveCount: visibleCustomers.filter((c) => c.status === 'inactive').length,
    pipelineValue,
    wonDealsValue,
    openDealsCount,
    stageBreakdown,
  };
}
