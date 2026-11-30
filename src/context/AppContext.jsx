'use client';

import { createContext, useCallback, useContext, useReducer, useEffect, useRef } from 'react';
import { eventForAction, track } from '../utils/analytics';
import { STORAGE_KEYS, loadFromStorage, saveToStorage } from '../utils/storage';
import { DEFAULT_CATEGORIES, INCOME_CATEGORIES } from '../utils/categories';
import { initialSettings, initialSyncMeta, trackedReducer } from './appReducer';

const AppContext = createContext(null);

function loadInitialState() {
  const settings = loadFromStorage(STORAGE_KEYS.SETTINGS) || initialSettings;
  const accounts = loadFromStorage(STORAGE_KEYS.ACCOUNTS) || [];
  const transactions = loadFromStorage(STORAGE_KEYS.TRANSACTIONS) || [];
  const categories = loadFromStorage(STORAGE_KEYS.CATEGORIES) || {
    expense: DEFAULT_CATEGORIES,
    income: INCOME_CATEGORIES,
  };
  const plannedPayments = loadFromStorage(STORAGE_KEYS.PLANNED_PAYMENTS) || [];
  const splitLedger = loadFromStorage(STORAGE_KEYS.SPLIT_LEDGER) || [];
  const budgets = loadFromStorage(STORAGE_KEYS.BUDGETS) || [];
  const syncMeta = loadFromStorage(STORAGE_KEYS.SYNC_META) || initialSyncMeta;

  return { settings, accounts, transactions, categories, plannedPayments, splitLedger, budgets, syncMeta };
}

export function AppProvider({ children }) {
  const [state, baseDispatch] = useReducer(trackedReducer, null, loadInitialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Same dispatch, plus the matching anonymous usage event (see utils/analytics).
  const dispatch = useCallback((action) => {
    const event = eventForAction(action, stateRef.current);
    if (event) track(...event);
    baseDispatch(action);
  }, []);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.SETTINGS, state.settings);
  }, [state.settings]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.ACCOUNTS, state.accounts);
  }, [state.accounts]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.TRANSACTIONS, state.transactions);
  }, [state.transactions]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.CATEGORIES, state.categories);
  }, [state.categories]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.PLANNED_PAYMENTS, state.plannedPayments);
  }, [state.plannedPayments]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.SPLIT_LEDGER, state.splitLedger);
  }, [state.splitLedger]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.BUDGETS, state.budgets);
  }, [state.budgets]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.SYNC_META, state.syncMeta);
  }, [state.syncMeta]);

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
