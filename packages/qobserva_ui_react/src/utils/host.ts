import { createContext, ReactNode, useContext } from 'react';

/** What an application that shows these pages inside its own frame can change. The defaults are QObserva Local. */
export interface Host {
  canEdit: boolean; // may this person name algorithms
  firstRun?: ReactNode; // shown on Home until the first run arrives
  unavailable: string; // what to check when the runs cannot be loaded
}

export const HostContext = createContext<Host>({ canEdit: true, unavailable: 'Check that qobserva up is still running, then reload this page.' });
export const useHost = () => useContext(HostContext);
