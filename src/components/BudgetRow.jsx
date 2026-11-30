'use client';

import { formatCurrency } from '../utils/currencies';
import { BUDGET_WARN_AT, budgetUsed } from '../utils/budgets';
import './BudgetRow.css';

/** One budget: name, spent of limit, a bar, and what's left (or over). */
export default function BudgetRow({ budget, currency, onClick }) {
  const used = budgetUsed(budget);
  const over = budget.spent > budget.amount;
  const level = over ? 'over' : used >= BUDGET_WARN_AT ? 'warn' : 'ok';
  const left = budget.amount - budget.spent;
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className="budget-row" onClick={onClick}>
      <div className="budget-row-head">
        <span className="budget-row-icon" aria-hidden="true">{budget.icon}</span>
        <span className="budget-row-name">{budget.name}</span>
        <span className="budget-row-amount">
          {formatCurrency(budget.spent, currency)} of {formatCurrency(budget.amount, currency)}
        </span>
      </div>
      <div
        className="budget-row-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.round(used * 100))}
        aria-label={`${budget.name} budget`}
      >
        <div className={`budget-row-fill ${level}`} style={{ width: `${Math.min(100, used * 100)}%` }} />
      </div>
      <span className={`budget-row-left ${over ? 'over' : ''}`}>
        {over ? `${formatCurrency(-left, currency)} over` : `${formatCurrency(left, currency)} left`} · {Math.round(used * 100)}%
      </span>
    </Tag>
  );
}
