'use client';

import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import BudgetRow from '../components/BudgetRow';
import { budgetProgress } from '../utils/budgets';
import { formatCurrency } from '../utils/currencies';
import { track } from '../utils/analytics';
import './Budgets.css';

export default function Budgets() {
  const { state, dispatch } = useApp();
  const toast = useToast();
  const currency = state.settings.currency;
  const budgets = useMemo(() => budgetProgress(state), [state]);
  const categories = state.categories.expense || [];
  // null = the overall budget; undefined = dialog closed
  const [editing, setEditing] = useState(undefined);
  const [isNew, setIsNew] = useState(false);
  const [amount, setAmount] = useState('');

  const overall = budgets.find((b) => !b.categoryId);
  const byCategory = budgets.filter((b) => b.categoryId);
  const taken = new Set(budgets.map((b) => b.categoryId));
  const choices = [...(taken.has(null) ? [] : [null]), ...categories.filter((c) => !taken.has(c.id)).map((c) => c.id)];
  const nameOf = (id) => (id ? categories.find((c) => c.id === id)?.name || 'Category' : 'All spending');
  const existing = editing === undefined ? undefined : budgets.find((b) => (b.categoryId || null) === editing);
  const month = new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  function open(categoryId, asNew) {
    const b = budgets.find((x) => (x.categoryId || null) === categoryId);
    setEditing(categoryId);
    setIsNew(asNew);
    setAmount(b ? String(b.amount) : '');
  }

  function close() {
    setEditing(undefined);
  }

  function save() {
    const value = parseFloat(amount);
    if (!(value > 0)) {
      toast('Enter an amount', 'warning');
      return;
    }
    dispatch({ type: 'SET_BUDGET', payload: { categoryId: editing, amount: Math.round(value * 100) / 100 } });
    track('budget_set', { kind: editing ? 'category' : 'overall', new: !existing });
    toast(existing ? 'Budget updated' : 'Budget added', 'success');
    close();
  }

  function remove() {
    if (!existing || !window.confirm(`Delete the ${nameOf(editing)} budget? Your transactions stay as they are.`)) return;
    dispatch({ type: 'DELETE_BUDGET', payload: existing.id });
    track('budget_deleted', { kind: editing ? 'category' : 'overall' });
    close();
  }

  return (
    <div className="page budgets-page">
      <h1 className="page-title">Budgets</h1>
      <p className="budgets-intro">
        {month} · budgets reset on the 1st. Expenses count the way Analytics counts them.
      </p>

      {budgets.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🎯</div>
          <p>Set a monthly limit for all your spending, or for categories like Food or Shopping, and see how much is left.</p>
        </div>
      ) : null}

      {overall ? (
        <div className="card budgets-card">
          <BudgetRow budget={overall} currency={currency} onClick={() => open(null, false)} />
        </div>
      ) : budgets.length > 0 ? (
        <button type="button" className="btn btn-outline btn-full budgets-overall-btn" onClick={() => open(null, true)}>
          <i className="fa-solid fa-plus" /> Set a limit for all spending
        </button>
      ) : null}

      {byCategory.length > 0 ? (
        <>
          <h2 className="budgets-section">Categories</h2>
          <div className="card budgets-card">
            {byCategory.map((b) => (
              <BudgetRow key={b.id} budget={b} currency={currency} onClick={() => open(b.categoryId, false)} />
            ))}
          </div>
        </>
      ) : null}

      {choices.length > 0 ? (
        <button type="button" className="btn btn-primary btn-full" onClick={() => open(choices[0], true)}>
          <i className="fa-solid fa-plus" /> Add budget
        </button>
      ) : null}

      <Modal isOpen={editing !== undefined} onClose={close} title={existing ? `${nameOf(editing)} budget` : 'Add budget'}>
        {isNew && !existing ? (
          <div className="form-group">
            <label className="form-label">Budget for</label>
            <div className="budgets-choices">
              {choices.map((id) => (
                <button
                  key={id || 'overall'}
                  type="button"
                  className={`budgets-choice ${id === editing ? 'active' : ''}`}
                  onClick={() => setEditing(id)}
                >
                  {id ? categories.find((c) => c.id === id)?.icon : '🎯'} {nameOf(id)}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className="form-group">
          <label className="form-label" htmlFor="budget-amount">Monthly limit</label>
          <input
            id="budget-amount"
            className="form-input"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            placeholder="0"
            autoFocus
          />
          {editing === null ? <p className="budgets-hint">All expenses in a month, across categories.</p> : null}
        </div>
        {existing ? (
          <p className="budgets-hint">Spent this month: {formatCurrency(existing.spent, currency)}</p>
        ) : null}
        <button type="button" className="btn btn-primary btn-full" onClick={save} style={{ marginTop: 8 }}>
          {existing ? 'Save changes' : 'Add budget'}
        </button>
        {existing ? (
          <button type="button" className="btn btn-danger btn-full" onClick={remove} style={{ marginTop: 8 }}>
            Delete budget
          </button>
        ) : null}
      </Modal>
    </div>
  );
}
