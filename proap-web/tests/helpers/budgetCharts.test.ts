import { describe, expect, it } from 'vitest';
import {
  budgetUsage,
  budgetWaterfall,
  monthlyBalance,
  parseRequestDate,
} from '../../src/helpers/budgetCharts';
import { AssistanceIdValueDTO } from '../../src/services/budgetService';

const request = (
  data: Partial<AssistanceIdValueDTO>,
): AssistanceIdValueDTO => ({
  id: 1,
  value: 0,
  createdAt: '2026-01-10',
  dataAvaliacaoProap: '-',
  avaliadorProap: '-',
  ...data,
});

const requests = [
  request({ value: 600, perfil: 'Docente e Admin', createdAt: '2026-01-10' }),
  request({ value: 300, perfil: 'Discente', createdAt: '2026-02-05' }),
  // Extra: vale o valor aprovado, não o custo final do CEAPG que vem em `value`.
  request({
    isExtra: true,
    value: 50,
    valorAprovado: 400,
    createdAt: '15/03/2026 10:30',
  }),
  request({ value: 999, perfil: 'Docente', createdAt: '2025-12-31' }),
];

describe('parseRequestDate', () => {
  it('aceita os formatos devolvidos pela API', () => {
    expect(parseRequestDate('2026-03-15')).toEqual({ year: 2026, month: 3 });
    expect(parseRequestDate('15/03/2026 10:30')).toEqual({
      year: 2026,
      month: 3,
    });
    expect(parseRequestDate([2026, 3, 15])).toEqual({ year: 2026, month: 3 });
    expect(parseRequestDate(undefined)).toBeNull();
  });
});

describe('monthlyBalance', () => {
  it('acumula os aprovados do ano e permite saldo negativo', () => {
    expect(
      monthlyBalance(1000, requests, 2026, new Date(2026, 3, 1)),
    ).toEqual([
      { mes: 'Jan', saldo: 400 },
      { mes: 'Fev', saldo: 100 },
      { mes: 'Mar', saldo: -300 },
      { mes: 'Abr', saldo: -300 },
    ]);
  });

  it('mostra os 12 meses de um ano encerrado e nada de um ano futuro', () => {
    const today = new Date(2026, 3, 1);
    expect(monthlyBalance(1000, requests, 2025, today)).toHaveLength(12);
    expect(monthlyBalance(1000, requests, 2027, today)).toEqual([]);
  });
});

describe('budgetWaterfall', () => {
  it('vai do orçamento ao saldo negativo, por categoria', () => {
    const steps = budgetWaterfall(1000, 1300, requests, 2026);
    expect(steps.map((s) => [s.nome, s.valor])).toEqual([
      ['Orçamento', 1000],
      ['Docentes', 600],
      ['Discentes', 300],
      ['Extras', 400],
      ['Saldo', -300],
    ]);
    expect(steps[3].faixa).toEqual([-300, 100]);
    expect(steps[4].faixa).toEqual([-300, 0]);
  });

  it('explicita a diferença quando o total do backend não bate', () => {
    const steps = budgetWaterfall(1000, 1500, requests, 2026);
    expect(steps.find((s) => s.nome === 'Não detalhado')?.valor).toBe(200);
    expect(steps.at(-1)?.valor).toBe(-500);
  });
});

describe('budgetUsage', () => {
  it('separa o que passou do limite', () => {
    expect(budgetUsage(136158, 149185.6)).toEqual({
      dentro: 136158,
      acima: 13027.6,
      disponivel: 0,
      percentual: 110,
    });
  });

  it('informa o disponível quando não há estouro', () => {
    expect(budgetUsage(1000, 250)).toEqual({
      dentro: 250,
      acima: 0,
      disponivel: 750,
      percentual: 25,
    });
  });
});
