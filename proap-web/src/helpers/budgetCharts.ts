import { AssistanceIdValueDTO } from '../services/budgetService';

const MONTHS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const round = (value: number) => Math.round(value * 100) / 100;

/** Aceita yyyy-MM-dd (ISO), dd/MM/yyyy [HH:mm] e o formato em array [ano, mês, dia]. */
export const parseRequestDate = (
  value: unknown,
): { year: number; month: number } | null => {
  if (Array.isArray(value)) {
    return { year: Number(value[0]), month: Number(value[1]) };
  }
  if (typeof value !== 'string') return null;

  const iso = value.match(/^(\d{4})-(\d{2})/);
  if (iso) return { year: Number(iso[1]), month: Number(iso[2]) };

  const br = value.match(/^\d{2}\/(\d{2})\/(\d{4})/);
  if (br) return { year: Number(br[2]), month: Number(br[1]) };

  return null;
};

/** Valor aprovado em reunião: o mesmo critério usado pelo backend no orçamento utilizado. */
const approvedValue = (request: AssistanceIdValueDTO) =>
  Number((request.isExtra ? request.valorAprovado : request.value) ?? 0);

const requestsOfYear = (requests: AssistanceIdValueDTO[], year: number) =>
  requests.flatMap((request) => {
    const date = parseRequestDate(request.createdAt);
    return date && date.year === year ? [{ request, month: date.month }] : [];
  });

export interface MonthlyBalance {
  mes: string;
  saldo: number;
}

export const monthlyBalance = (
  totalBudget: number,
  requests: AssistanceIdValueDTO[],
  year: number,
  today: Date = new Date(),
): MonthlyBalance[] => {
  if (year > today.getFullYear()) return [];

  const ofYear = requestsOfYear(requests, year);
  const lastMonth =
    year < today.getFullYear()
      ? 12
      : Math.max(today.getMonth() + 1, ...ofYear.map((item) => item.month));

  let balance = totalBudget;
  return MONTHS.slice(0, lastMonth).map((mes, index) => {
    balance -= ofYear
      .filter((item) => item.month === index + 1)
      .reduce((sum, item) => sum + approvedValue(item.request), 0);
    return { mes, saldo: round(balance) };
  });
};

export interface WaterfallStep {
  nome: string;
  /** Valor exibido no rótulo e no tooltip. */
  valor: number;
  /** Extremos da barra flutuante: [menor, maior]. */
  faixa: [number, number];
  tipo: 'orcamento' | 'gasto' | 'saldo';
}

export const budgetWaterfall = (
  totalBudget: number,
  usedBudget: number,
  requests: AssistanceIdValueDTO[],
  year: number,
): WaterfallStep[] => {
  const totals = { Docentes: 0, Discentes: 0, 'Outros perfis': 0, Extras: 0 };

  requestsOfYear(requests, year).forEach(({ request }) => {
    const profile = (request.perfil ?? '').toUpperCase();
    const category = request.isExtra
      ? 'Extras'
      : profile.includes('DOCENTE')
        ? 'Docentes'
        : profile.includes('DISCENTE')
          ? 'Discentes'
          : 'Outros perfis';
    totals[category] += approvedValue(request);
  });

  // O total do backend é a referência: o que não for detalhado aparece à parte,
  // para a cascata sempre terminar no mesmo saldo dos cards.
  const detailed = Object.values(totals).reduce((sum, value) => sum + value, 0);
  const spending = [
    ...Object.entries(totals),
    ['Não detalhado', usedBudget - detailed] as [string, number],
  ].filter(([, value]) => Math.abs(value) >= 0.01);

  let balance = totalBudget;
  const steps: WaterfallStep[] = spending.map(([nome, value]) => {
    const next = balance - value;
    const step: WaterfallStep = {
      nome,
      valor: round(value),
      faixa: [round(Math.min(balance, next)), round(Math.max(balance, next))],
      tipo: 'gasto',
    };
    balance = next;
    return step;
  });

  const remaining = round(totalBudget - usedBudget);
  return [
    {
      nome: 'Orçamento',
      valor: totalBudget,
      faixa: [0, totalBudget],
      tipo: 'orcamento',
    },
    ...steps,
    {
      nome: 'Saldo',
      valor: remaining,
      faixa: [Math.min(0, remaining), Math.max(0, remaining)],
      tipo: 'saldo',
    },
  ];
};

export const budgetUsage = (totalBudget: number, used: number) => ({
  dentro: round(Math.min(used, totalBudget)),
  acima: round(Math.max(used - totalBudget, 0)),
  disponivel: round(Math.max(totalBudget - used, 0)),
  percentual: totalBudget > 0 ? Math.round((used / totalBudget) * 100) : 0,
});
