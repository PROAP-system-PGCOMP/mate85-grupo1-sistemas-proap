import React from 'react';
import { Box, Paper, Typography, useTheme } from '@mui/material';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  budgetUsage,
  budgetWaterfall,
  monthlyBalance,
} from '../../helpers/budgetCharts';
import { formatNumberToBRL } from '../../helpers/formatter';
import { AssistanceIdValueDTO } from '../../services/budgetService';

interface BudgetChartsProps {
  year: number;
  totalBudget: number;
  usedBudget: number;
  usedCeapgBudget: number;
  requests: AssistanceIdValueDTO[];
}

const compact = (value: number) =>
  new Intl.NumberFormat('pt-BR', { notation: 'compact' }).format(value);

const ChartCard: React.FC<{
  title: string;
  description: string;
  children: React.ReactNode;
}> = ({ title, description, children }) => (
  <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
    <Typography variant="subtitle1" fontWeight="bold">
      {title}
    </Typography>
    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
      {description}
    </Typography>
    {children}
  </Paper>
);

const BudgetCharts: React.FC<BudgetChartsProps> = ({
  year,
  totalBudget,
  usedBudget,
  usedCeapgBudget,
  requests,
}) => {
  const theme = useTheme();
  const withinColor = theme.palette.primary.main;
  const overColor = theme.palette.error.main;

  const usage = [
    { nome: 'Aprovado em reunião', total: usedBudget },
    { nome: 'Real (CEAPG)', total: usedCeapgBudget },
  ].map((item) => ({ ...item, ...budgetUsage(totalBudget, item.total) }));

  const months = monthlyBalance(totalBudget, requests, year);
  const steps = budgetWaterfall(totalBudget, usedBudget, requests, year);

  return (
    // O texto dos gráficos (SVG) herda a fonte daqui; sem isso cai na serifada do navegador.
    <Box sx={{ mb: 2, fontFamily: theme.typography.fontFamily }}>
      <ChartCard
        title="Consumo contra o limite"
        description={`Limite de ${year}: ${formatNumberToBRL(totalBudget)}`}
      >
        <Box sx={{ pb: 3 }}>
          {usage.map((item) => (
            <Typography key={item.nome} variant="body2">
              <Box component="strong" sx={{ fontWeight: 'bold' }}>
                {item.nome}:
              </Box>{' '}
              {formatNumberToBRL(item.total)} · {item.percentual}% ·{' '}
              <Box
                component="span"
                sx={{ color: item.acima > 0 ? 'error.main' : 'text.secondary' }}
              >
                {item.acima > 0
                  ? `estouro de ${formatNumberToBRL(item.acima)}`
                  : `disponível ${formatNumberToBRL(item.disponivel)}`}
              </Box>
            </Typography>
          ))}
        </Box>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={usage} layout="vertical" margin={{ right: 30 }}>
            <XAxis type="number" tickFormatter={compact} />
            <YAxis type="category" dataKey="nome" width={170} />
            <Tooltip formatter={(value: number) => formatNumberToBRL(value)} />
            <Legend />
            <Bar
              dataKey="dentro"
              name="Dentro do orçamento"
              stackId="uso"
              fill={withinColor}
              barSize={22}
            />
            <Bar
              dataKey="acima"
              name="Acima do orçamento"
              stackId="uso"
              fill={overColor}
            />
            {usage.some((item) => item.disponivel > 0) && (
              <Bar
                dataKey="disponivel"
                name="Disponível"
                stackId="uso"
                fill={theme.palette.grey[300]}
              />
            )}
            <ReferenceLine
              x={totalBudget}
              stroke={theme.palette.text.primary}
              strokeDasharray="4 3"
            />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Saldo ao fim de cada mês"
        description="Orçamento menos o aprovado em reunião, acumulado pela data da solicitação. Em vermelho, saldo negativo."
      >
        {months.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            Ainda não há meses para exibir em {year}.
          </Typography>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={months}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="mes" />
              <YAxis tickFormatter={compact} />
              <Tooltip
                formatter={(value: number) => [
                  formatNumberToBRL(value),
                  'Saldo',
                ]}
              />
              <ReferenceLine y={0} stroke={theme.palette.text.secondary} />
              <Bar dataKey="saldo">
                {months.map((month) => (
                  <Cell
                    key={month.mes}
                    fill={month.saldo < 0 ? overColor : withinColor}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title="Para onde foi o orçamento"
        description="Do orçamento total até o saldo, descontando o aprovado de cada categoria."
      >
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={steps} margin={{ top: 20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="nome" interval={0} />
            <YAxis tickFormatter={compact} />
            <Tooltip
              formatter={(_value, _name, item: any) => [
                formatNumberToBRL(item.payload.valor),
                item.payload.tipo === 'gasto' ? 'Aprovado' : 'Valor',
              ]}
            />
            <ReferenceLine y={0} stroke={theme.palette.text.secondary} />
            <Bar dataKey="faixa">
              {steps.map((step) => (
                <Cell
                  key={step.nome}
                  fill={
                    step.tipo === 'gasto'
                      ? theme.palette.grey[500]
                      : step.valor < 0
                        ? overColor
                        : withinColor
                  }
                />
              ))}
              <LabelList
                position="top"
                fontSize={12}
                valueAccessor={(entry: any) => compact(entry.payload.valor)}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </Box>
  );
};

export default BudgetCharts;
