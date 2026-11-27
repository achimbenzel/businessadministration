// "Ergebnisse löschen" with a confirmation — used on the overview page and in the presenter view.
import { useState } from 'react';
import { api } from './api.js';
import { useConfirm } from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';

export function usePollReset() {
  const { confirm, dialog } = useConfirm();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const reset = async (poll, total) => {
    if (!(await confirm({
      title: 'Ergebnisse löschen?',
      message: `Alle ${total} Stimmen zu „${poll.question}“ werden gelöscht. Danach kann jedes Handy wieder abstimmen.`,
      confirmLabel: 'Löschen', danger: true,
    }))) return;
    setBusy(true);
    try { await api.resetPoll(poll.id); toast('Ergebnisse gelöscht', { kind: 'ok' }); } catch (err) { toast(err.message, { kind: 'error' }); }
    setBusy(false);
  };
  return { reset, busy, dialog };
}
