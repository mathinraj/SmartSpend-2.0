'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useApp } from '../context/AppContext';
import { track } from '../utils/analytics';
import { useIsDesktop } from '../hooks/useMediaQuery';
import { formatCurrency } from '../utils/currencies';
import { formatDate, getAccountIcon, toDateInputValue } from '../utils/helpers';
import Modal from '../components/Modal';
import './Transactions.css';

const SEARCH_FIELDS = [
  { id: 'all', label: 'All' },
  { id: 'note', label: 'Note' },
  { id: 'category', label: 'Category' },
  { id: 'amount', label: 'Amount' },
  { id: 'account', label: 'Account' },
];

export default function Transactions() {
  const { state, dispatch } = useApp();
  const { accounts, transactions, categories, settings } = state;
  const currency = settings.currency;
  const router = useRouter();

  const isDesktop = useIsDesktop();
  const [openMenuId, setOpenMenuId] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!openMenuId) return;
    function handleTap(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpenMenuId(null);
    }
    document.addEventListener('mousedown', handleTap);
    document.addEventListener('touchstart', handleTap);
    return () => { document.removeEventListener('mousedown', handleTap); document.removeEventListener('touchstart', handleTap); };
  }, [openMenuId]);

  const FILTER_KEY = 'spendtraq_txn_filters';
  function loadSavedFilters() {
    try {
      const saved = sessionStorage.getItem(FILTER_KEY);
      if (saved) { sessionStorage.removeItem(FILTER_KEY); return JSON.parse(saved); }
    } catch { /* ignore */ }
    return null;
  }
  const savedFilters = useRef(loadSavedFilters());

  const [typeFilter, setTypeFilter] = useState(savedFilters.current?.typeFilter || 'all');
  const [search, setSearch] = useState(savedFilters.current?.search || '');
  const [searchField, setSearchField] = useState(savedFilters.current?.searchField || 'all');
  const [showFilters, setShowFilters] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [calMonth, setCalMonth] = useState(() => { const d = new Date(); return { year: d.getFullYear(), month: d.getMonth() }; });
  const [selectedDate, setSelectedDate] = useState(savedFilters.current?.selectedDate || null);
  const [showRunningBalance, setShowRunningBalance] = useState(false);

  // Advanced filters
  const [filterCategoryIds, setFilterCategoryIds] = useState(savedFilters.current?.filterCategoryIds || []);
  // Opened from an account ("?account=<id>"): show that account's transactions.
  const searchParams = useSearchParams();
  const accountParam = searchParams.get('account');
  const [filterAccountIds, setFilterAccountIds] = useState(
    accountParam ? [accountParam] : savedFilters.current?.filterAccountIds || []
  );
  useEffect(() => {
    // Drop the parameter so the filter doesn't come back after the user clears it.
    if (accountParam) router.replace('/transactions', { scroll: false });
  }, [accountParam, router]);
  const [filterDateFrom, setFilterDateFrom] = useState(savedFilters.current?.filterDateFrom || '');
  const [filterDateTo, setFilterDateTo] = useState(savedFilters.current?.filterDateTo || '');
  const [filterAmountMin, setFilterAmountMin] = useState(savedFilters.current?.filterAmountMin || '');
  const [filterAmountMax, setFilterAmountMax] = useState(savedFilters.current?.filterAmountMax || '');

  function saveFiltersAndNavigate(path) {
    const filters = { typeFilter, search, searchField, selectedDate, filterCategoryIds, filterAccountIds, filterDateFrom, filterDateTo, filterAmountMin, filterAmountMax };
    sessionStorage.setItem(FILTER_KEY, JSON.stringify(filters));
    router.push(path);
  }

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filterCategoryIds.length) n++;
    if (filterAccountIds.length) n++;
    if (filterDateFrom || filterDateTo) n++;
    if (filterAmountMin || filterAmountMax) n++;
    return n;
  }, [filterCategoryIds, filterAccountIds, filterDateFrom, filterDateTo, filterAmountMin, filterAmountMax]);

  // Usage events: which kinds of filter are on (never their values), and that search was used at all.
  const filterKinds = [
    filterCategoryIds.length > 0 && 'category',
    filterAccountIds.length > 0 && 'account',
    (filterDateFrom || filterDateTo) && 'date',
    (filterAmountMin || filterAmountMax) && 'amount',
    typeFilter !== 'all' && 'type',
  ].filter(Boolean).join(',');
  useEffect(() => {
    if (filterKinds) track('filter_used', { filter_kinds: filterKinds });
  }, [filterKinds]);
  const searchTracked = useRef(false);
  useEffect(() => {
    if (!search || searchTracked.current) return;
    searchTracked.current = true;
    track('search_used', { field: searchField });
  }, [search, searchField]);

  function toggleFilterCategory(id) {
    setFilterCategoryIds((prev) => prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]);
  }

  function toggleFilterAccount(id) {
    setFilterAccountIds((prev) => prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]);
  }

  function getCategoryName(txn) {
    if (txn.type === 'transfer') return 'Transfer';
    const catList = txn.type === 'income' ? categories.income : categories.expense;
    const cat = catList.find((c) => c.id === txn.categoryId);
    return cat ? cat.name : 'Unknown';
  }

  function getCategoryIcon(txn) {
    if (txn.type === 'transfer') return '🔄';
    const catList = txn.type === 'income' ? categories.income : categories.expense;
    const cat = catList.find((c) => c.id === txn.categoryId);
    return cat ? cat.icon : '📦';
  }

  function getCategoryColor(txn) {
    if (txn.type === 'transfer') return '#6C5CE7';
    const catList = txn.type === 'income' ? categories.income : categories.expense;
    const cat = catList.find((c) => c.id === txn.categoryId);
    return cat ? cat.color : '#B2BEC3';
  }

  function getSubcategoryName(txn) {
    if (txn.type !== 'expense' || !txn.subcategoryId) return null;
    const cat = categories.expense.find((c) => c.id === txn.categoryId);
    if (!cat) return null;
    const sub = cat.subcategories.find((s) => s.id === txn.subcategoryId);
    return sub ? sub.name : null;
  }

  function getAccountName(id) {
    const acc = accounts.find((a) => a.id === id);
    return acc ? acc.name : 'Deleted';
  }

  function matchesSearch(txn) {
    if (!search.trim()) return true;
    const q = search.toLowerCase();

    const noteMatch = txn.note && txn.note.toLowerCase().includes(q);
    const catMatch = getCategoryName(txn).toLowerCase().includes(q);
    const amountMatch = String(txn.amount).includes(q);
    const accountMatch = txn.type === 'transfer'
      ? (getAccountName(txn.fromAccountId).toLowerCase().includes(q) || getAccountName(txn.toAccountId).toLowerCase().includes(q))
      : (txn.accountId && getAccountName(txn.accountId).toLowerCase().includes(q));

    if (searchField === 'note') return noteMatch;
    if (searchField === 'category') return catMatch;
    if (searchField === 'amount') return amountMatch;
    if (searchField === 'account') return accountMatch;
    return noteMatch || catMatch || amountMatch || accountMatch;
  }

  const filtered = useMemo(() => {
    let result = [...transactions];

    if (typeFilter !== 'all') result = result.filter((t) => t.type === typeFilter);
    if (search.trim()) result = result.filter(matchesSearch);

    if (filterCategoryIds.length) result = result.filter((t) => filterCategoryIds.includes(t.categoryId));
    if (filterAccountIds.length) {
      result = result.filter((t) =>
        filterAccountIds.includes(t.accountId) || filterAccountIds.includes(t.fromAccountId) || filterAccountIds.includes(t.toAccountId)
      );
    }
    if (filterDateFrom) result = result.filter((t) => t.date >= filterDateFrom);
    if (filterDateTo) result = result.filter((t) => t.date <= filterDateTo);
    if (filterAmountMin) result = result.filter((t) => t.amount >= parseFloat(filterAmountMin));
    if (filterAmountMax) result = result.filter((t) => t.amount <= parseFloat(filterAmountMax));

    return result;
  }, [transactions, typeFilter, search, searchField, filterCategoryIds, filterAccountIds, filterDateFrom, filterDateTo, filterAmountMin, filterAmountMax]);

  const grouped = useMemo(() => {
    const groups = {};
    filtered.forEach((t) => {
      if (!groups[t.date]) groups[t.date] = [];
      groups[t.date].push(t);
    });
    Object.values(groups).forEach((txns) => {
      txns.sort((a, b) => {
        if (a.time && b.time) return b.time.localeCompare(a.time);
        if (a.time) return -1;
        if (b.time) return 1;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
    });
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [filtered]);

  function handleDelete(id) {
    if (window.confirm('Delete this transaction?')) {
      dispatch({ type: 'DELETE_TRANSACTION', payload: id });
    }
  }

  function handleEdit(txn) {
    saveFiltersAndNavigate(`/add?edit=${txn.id}`);
  }

  function clearFilters() {
    setFilterCategoryIds([]);
    setFilterAccountIds([]);
    setFilterDateFrom('');
    setFilterDateTo('');
    setFilterAmountMin('');
    setFilterAmountMax('');
  }

  const runningBalances = useMemo(() => {
    if (!showRunningBalance) return {};
    const balMap = {};
    accounts.forEach((a) => { balMap[a.id] = a.balance; });
    const sorted = [...transactions].sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      if (a.time && b.time) return b.time.localeCompare(a.time);
      if (a.time) return -1;
      if (b.time) return 1;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
    const result = {};
    sorted.forEach((t) => {
      if (t.type === 'income' && t.accountId) {
        result[t.id] = balMap[t.accountId] ?? null;
        balMap[t.accountId] = (balMap[t.accountId] || 0) - t.amount;
      } else if (t.type === 'expense' && t.accountId) {
        result[t.id] = balMap[t.accountId] ?? null;
        balMap[t.accountId] = (balMap[t.accountId] || 0) + t.amount;
      } else if (t.type === 'transfer') {
        result[t.id] = balMap[t.toAccountId] ?? null;
        if (t.fromAccountId) balMap[t.fromAccountId] = (balMap[t.fromAccountId] || 0) + t.amount;
        if (t.toAccountId) balMap[t.toAccountId] = (balMap[t.toAccountId] || 0) - t.amount;
      }
    });
    return result;
  }, [showRunningBalance, transactions, accounts]);

  const allCategories = [...categories.expense, ...categories.income];

  const calendarData = useMemo(() => {
    const map = {};
    transactions.forEach((t) => {
      if (!map[t.date]) map[t.date] = { count: 0, income: 0, expense: 0 };
      map[t.date].count++;
      if (t.type === 'income') map[t.date].income += t.amount;
      if (t.type === 'expense') map[t.date].expense += t.amount;
    });
    return map;
  }, [transactions]);

  const calendarDays = useMemo(() => {
    const { year, month } = calMonth;
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ day: d, date: dateStr, data: calendarData[dateStr] || null });
    }
    return days;
  }, [calMonth, calendarData]);

  const calMonthLabel = new Date(calMonth.year, calMonth.month).toLocaleString('default', { month: 'long', year: 'numeric' });

  function handleCalPrev() {
    setCalMonth((prev) => prev.month === 0 ? { year: prev.year - 1, month: 11 } : { ...prev, month: prev.month - 1 });
  }

  function handleCalNext() {
    setCalMonth((prev) => prev.month === 11 ? { year: prev.year + 1, month: 0 } : { ...prev, month: prev.month + 1 });
  }

  function handleDayClick(dateStr) {
    if (selectedDate === dateStr) {
      setSelectedDate(null);
      setFilterDateFrom('');
      setFilterDateTo('');
    } else {
      setSelectedDate(dateStr);
      setFilterDateFrom(dateStr);
      setFilterDateTo(dateStr);
      setShowCalendar(false);
    }
  }

  const todayStr = toDateInputValue(new Date());

  return (
    <div className="page">
      <h1 className="page-title">Transactions</h1>

      {/* Search bar with filter icon */}
      <div className="txn-search-bar">
        <i className="fa-solid fa-magnifying-glass txn-search-icon" />
        <input
          type="text"
          className="txn-search-input"
          placeholder="Search transactions..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button className="txn-search-clear" onClick={() => { setSearch(''); setSearchField('all'); }}>
            <i className="fa-solid fa-xmark" />
          </button>
        )}
        <button
          className={`txn-filter-btn ${showCalendar || selectedDate ? 'has-filters' : ''}`}
          onClick={() => {
            if (selectedDate) {
              setSelectedDate(null);
              setFilterDateFrom('');
              setFilterDateTo('');
              setShowCalendar(false);
            } else {
              setShowCalendar(!showCalendar);
            }
          }}
          title="Calendar view"
        >
          <i className={`fa-regular fa-calendar${selectedDate ? '-check' : ''}`} />
        </button>
        <button className={`txn-filter-btn ${activeFilterCount > 0 ? 'has-filters' : ''}`} onClick={() => setShowFilters(true)}>
          <i className="fa-solid fa-sliders" />
          {activeFilterCount > 0 && <span className="filter-badge">{activeFilterCount}</span>}
        </button>
      </div>

      {/* Search field selector row */}
      {search.trim() && (
        <div className="search-field-row">
          <span className="search-field-label">Search in:</span>
          {SEARCH_FIELDS.map((f) => (
            <button
              key={f.id}
              className={`search-field-chip ${searchField === f.id ? 'active' : ''}`}
              onClick={() => setSearchField(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {showCalendar && (
        <div className="txn-calendar">
          <div className="cal-header">
            <button className="cal-nav-btn" onClick={handleCalPrev}><i className="fa-solid fa-chevron-left" /></button>
            <span className="cal-month-label">{calMonthLabel}</span>
            <button className="cal-nav-btn" onClick={handleCalNext}><i className="fa-solid fa-chevron-right" /></button>
          </div>
          <div className="cal-weekdays">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <span key={i} className="cal-weekday">{d}</span>
            ))}
          </div>
          <div className="cal-grid">
            {calendarDays.map((cell, i) => (
              <button
                key={i}
                className={`cal-day ${!cell ? 'empty' : ''} ${cell?.date === todayStr ? 'today' : ''} ${cell?.date === selectedDate ? 'selected' : ''} ${cell?.data ? 'has-data' : ''}`}
                disabled={!cell}
                onClick={() => cell && handleDayClick(cell.date)}
              >
                {cell && (
                  <>
                    <span className="cal-day-num">{cell.day}</span>
                    {cell.data && (
                      <div className="cal-day-dots">
                        {cell.data.expense > 0 && <span className="cal-dot cal-dot-expense" />}
                        {cell.data.income > 0 && <span className="cal-dot cal-dot-income" />}
                      </div>
                    )}
                    {cell.data && <span className="cal-day-count">{cell.data.count}</span>}
                  </>
                )}
              </button>
            ))}
          </div>
          {selectedDate && calendarData[selectedDate] && (
            <div className="cal-day-summary">
              <span className="cal-summary-date">{formatDate(selectedDate)}</span>
              <span className="cal-summary-stat">
                {calendarData[selectedDate].count} txn{calendarData[selectedDate].count !== 1 ? 's' : ''}
                {calendarData[selectedDate].income > 0 && <span className="amount-positive"> +{formatCurrency(calendarData[selectedDate].income, currency)}</span>}
                {calendarData[selectedDate].expense > 0 && <span className="amount-negative"> -{formatCurrency(calendarData[selectedDate].expense, currency)}</span>}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="tabs">
        {['all', 'income', 'expense', 'transfer'].map((f) => (
          <button key={f} className={`tab ${typeFilter === f ? 'active' : ''}`} onClick={() => setTypeFilter(f)}>
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Active filter chips */}
      {activeFilterCount > 0 && (
        <div className="active-filters-row">
          {filterCategoryIds.map((cid) => {
            const cat = allCategories.find((c) => c.id === cid);
            return (
              <span key={cid} className="active-filter-chip">
                <i className="fa-solid fa-tag" /> {cat?.name || cid}
                <button onClick={() => toggleFilterCategory(cid)}><i className="fa-solid fa-xmark" /></button>
              </span>
            );
          })}
          {filterAccountIds.map((aid) => (
            <span key={aid} className="active-filter-chip">
              <i className="fa-solid fa-wallet" /> {getAccountName(aid)}
              <button onClick={() => toggleFilterAccount(aid)}><i className="fa-solid fa-xmark" /></button>
            </span>
          ))}
          {(filterDateFrom || filterDateTo) && (
            <span className="active-filter-chip">
              <i className="fa-regular fa-calendar" /> {filterDateFrom || '...'} — {filterDateTo || '...'}
              <button onClick={() => { setFilterDateFrom(''); setFilterDateTo(''); }}><i className="fa-solid fa-xmark" /></button>
            </span>
          )}
          {(filterAmountMin || filterAmountMax) && (
            <span className="active-filter-chip">
              <i className="fa-solid fa-coins" /> {filterAmountMin || '0'} – {filterAmountMax || '∞'}
              <button onClick={() => { setFilterAmountMin(''); setFilterAmountMax(''); }}><i className="fa-solid fa-xmark" /></button>
            </span>
          )}
          <button className="clear-all-filters" onClick={clearFilters}>Clear all</button>
        </div>
      )}

      <div className="txn-toolbar">
        <p className="txn-result-count">{filtered.length} transaction{filtered.length !== 1 ? 's' : ''}</p>
        <button
          className={`txn-balance-toggle ${showRunningBalance ? 'active' : ''}`}
          onClick={() => setShowRunningBalance(!showRunningBalance)}
          title="Show running balance"
        >
          <i className="fa-solid fa-scale-balanced" />
          <span>Balance</span>
        </button>
      </div>

      {grouped.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><i className="fa-solid fa-receipt" /></div>
          <p>No transactions found</p>
        </div>
      ) : (
        grouped.map(([date, txns]) => (
          <div key={date} className="txn-date-group">
            <p className="txn-date-label">{formatDate(date)}</p>
            <div className="txn-list">
              {txns.map((txn) => {
                const subName = getSubcategoryName(txn);
                return (
                  <div key={txn.id} className="txn-item" onClick={() => handleEdit(txn)}>
                    <div className="txn-icon" style={{ background: getCategoryColor(txn) + '20' }}>
                      {getCategoryIcon(txn)}
                    </div>
                    <div className="txn-info">
                      <p className="txn-name">
                        {txn.type === 'transfer'
                          ? `${getAccountName(txn.fromAccountId)} → ${getAccountName(txn.toAccountId)}`
                          : txn.note || getCategoryName(txn)}
                      </p>
                      <p className="txn-meta">
                        {getCategoryName(txn)}
                        {subName && ` · ${subName}`}
                        {txn.type !== 'transfer' && ` · ${getAccountName(txn.accountId)}`}
                        {txn.time && ` · ${txn.time}`}
                        {txn.isSplit && <span className="txn-split-badge">{txn.splitSettled ? '✓ Split' : '⏳ Split'}</span>}
                      </p>
                    </div>
                    <div className="txn-right">
                      <p className={`txn-amount ${txn.type === 'income' ? 'amount-positive' : txn.type === 'expense' ? 'amount-negative' : ''}`}>
                        {txn.type === 'income' ? '+' : txn.type === 'expense' ? '-' : ''}
                        {formatCurrency(txn.amount, currency)}
                      </p>
                      {showRunningBalance && runningBalances[txn.id] != null && (
                        <p className="txn-running-bal">
                          Bal: {formatCurrency(runningBalances[txn.id], currency)}
                        </p>
                      )}
                      {isDesktop ? (
                        <div className="txn-action-btns">
                          <button className="txn-action-btn edit" onClick={(e) => { e.stopPropagation(); handleEdit(txn); }} title="Edit">
                            <i className="fa-solid fa-pen" />
                          </button>
                          <button className="txn-action-btn delete" onClick={(e) => { e.stopPropagation(); handleDelete(txn.id); }} title="Delete">
                            <i className="fa-solid fa-trash-can" />
                          </button>
                        </div>
                      ) : (
                        <div className="txn-menu-wrap" ref={openMenuId === txn.id ? menuRef : null}>
                          <button className="txn-menu-trigger" onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === txn.id ? null : txn.id); }}>
                            <i className="fa-solid fa-ellipsis-vertical" />
                          </button>
                          {openMenuId === txn.id && (
                            <div className="txn-menu-popover">
                              <button className="txn-menu-item" onClick={(e) => { e.stopPropagation(); setOpenMenuId(null); handleEdit(txn); }}>
                                <i className="fa-solid fa-pen" /> Edit
                              </button>
                              <button className="txn-menu-item danger" onClick={(e) => { e.stopPropagation(); setOpenMenuId(null); handleDelete(txn.id); }}>
                                <i className="fa-solid fa-trash-can" /> Delete
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}

      {/* Filter Modal */}
      <Modal isOpen={showFilters} onClose={() => setShowFilters(false)} title="Filter Transactions">
        <div className="filter-panel">
          <div className="form-group">
            <label className="form-label"><i className="fa-solid fa-tag" style={{ marginRight: 6 }} />Categories {filterCategoryIds.length > 0 && <span className="filter-count">({filterCategoryIds.length})</span>}</label>
            {categories.expense.length > 0 && (
              <div className="filter-chip-section">
                <p className="filter-chip-section-label">Expense</p>
                <div className="filter-chip-grid">
                  {categories.expense.map((c) => (
                    <button key={c.id} type="button" className={`filter-chip ${filterCategoryIds.includes(c.id) ? 'selected' : ''}`} onClick={() => toggleFilterCategory(c.id)}>
                      <span className="filter-chip-icon">{c.icon}</span>
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {categories.income.length > 0 && (
              <div className="filter-chip-section">
                <p className="filter-chip-section-label">Income</p>
                <div className="filter-chip-grid">
                  {categories.income.map((c) => (
                    <button key={c.id} type="button" className={`filter-chip ${filterCategoryIds.includes(c.id) ? 'selected' : ''}`} onClick={() => toggleFilterCategory(c.id)}>
                      <span className="filter-chip-icon">{c.icon}</span>
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label"><i className="fa-solid fa-wallet" style={{ marginRight: 6 }} />Accounts {filterAccountIds.length > 0 && <span className="filter-count">({filterAccountIds.length})</span>}</label>
            <div className="filter-chip-grid">
              {accounts.map((a) => (
                <button key={a.id} type="button" className={`filter-chip ${filterAccountIds.includes(a.id) ? 'selected' : ''}`} onClick={() => toggleFilterAccount(a.id)}>
                  <span className="filter-chip-icon">{getAccountIcon(a.type, currency)}</span>
                  {a.name}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label"><i className="fa-regular fa-calendar" style={{ marginRight: 6 }} />Date Range</label>
            <div className="filter-date-row">
              <input type="date" className="form-input" placeholder="From" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} />
              <span className="filter-date-sep">to</span>
              <input type="date" className="form-input" placeholder="To" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label"><i className="fa-solid fa-coins" style={{ marginRight: 6 }} />Amount Range</label>
            <div className="filter-date-row">
              <input type="number" className="form-input" placeholder="Min" value={filterAmountMin} onChange={(e) => setFilterAmountMin(e.target.value)} />
              <span className="filter-date-sep">to</span>
              <input type="number" className="form-input" placeholder="Max" value={filterAmountMax} onChange={(e) => setFilterAmountMax(e.target.value)} />
            </div>
          </div>

          <div className="filter-actions">
            <button type="button" className="btn btn-outline" onClick={clearFilters}>
              <i className="fa-solid fa-rotate-left" /> Reset
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setShowFilters(false)}>
              <i className="fa-solid fa-check" /> Apply
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
