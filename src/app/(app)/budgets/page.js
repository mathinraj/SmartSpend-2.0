import Budgets from '../../../views/Budgets';

export const metadata = {
  title: 'Budgets',
  description: 'Set monthly spending limits, overall or per category, and see how much is left this month.',
};

export default function BudgetsPage() {
  return <Budgets />;
}
