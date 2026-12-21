import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { TaskExtras } from '../../hooks/useTaskExtras';
import { cn } from '../../lib/cn';
import { formatCompletedAt } from '../../lib/format';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { Input, Textarea } from '../../components/ui/input';

export function SubtasksSection({ extras }: { extras: TaskExtras }) {
  const [title, setTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const completedCount = extras.subtasks.filter((item) => item.completed).length;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || adding) return;
    setAdding(true);
    const ok = await extras.addSubtask(trimmed);
    setAdding(false);
    if (ok) setTitle('');
  };

  return (
    <section aria-label="Subtasks">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          Subtasks
        </h3>
        {extras.subtasks.length > 0 ? (
          <span className="text-[11px] tabular-nums text-fg-subtle">
            {completedCount}/{extras.subtasks.length}
          </span>
        ) : null}
      </div>

      {extras.subtasks.length > 0 ? (
        <ul className="mb-2 space-y-0.5">
          {extras.subtasks.map((subtask) => (
            <li
              key={subtask.id}
              className="group flex items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-surface-subtle/70"
            >
              <Checkbox
                id={`subtask-${subtask.id}`}
                checked={subtask.completed}
                onCheckedChange={(checked) =>
                  void extras.toggleSubtask(subtask.id, checked === true)
                }
                aria-label={`Mark subtask "${subtask.title}" as ${
                  subtask.completed ? 'not done' : 'done'
                }`}
              />
              <label
                htmlFor={`subtask-${subtask.id}`}
                className={cn(
                  'min-w-0 flex-1 cursor-pointer truncate text-[13px] transition-colors',
                  subtask.completed
                    ? 'text-fg-subtle line-through'
                    : 'text-fg',
                )}
              >
                {subtask.title}
              </label>
              <button
                type="button"
                onClick={() => void extras.deleteSubtask(subtask.id)}
                className="rounded-sm p-0.5 text-fg-subtle opacity-0 transition-all hover:bg-danger-soft hover:text-danger focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 group-hover:opacity-100"
                aria-label={`Delete subtask ${subtask.title}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <form onSubmit={(event) => void handleSubmit(event)} className="flex items-center gap-1.5">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Add a subtask…"
          aria-label="New subtask"
          className="h-8 text-[13px]"
          maxLength={500}
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon-sm"
          disabled={!title.trim() || adding}
          aria-label="Add subtask"
        >
          <Plus />
        </Button>
      </form>
    </section>
  );
}

export function NotesSection({ extras }: { extras: TaskExtras }) {
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const handleAdd = async () => {
    const trimmed = draft.trim();
    if (!trimmed || adding) return;
    setAdding(true);
    const ok = await extras.addNote(trimmed);
    setAdding(false);
    if (ok) setDraft('');
  };

  const startEdit = (id: string, content: string) => {
    setEditingId(id);
    setEditDraft(content);
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const ok = await extras.updateNote(editingId, editDraft);
    if (ok) {
      setEditingId(null);
      setEditDraft('');
    }
  };

  return (
    <section aria-label="Notes">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          Notes
        </h3>
        {extras.notes.length > 0 ? (
          <span className="text-[11px] tabular-nums text-fg-subtle">
            {extras.notes.length}
          </span>
        ) : null}
      </div>

      {extras.notes.length > 0 ? (
        <ul className="mb-2 space-y-1.5">
          {extras.notes.map((note) => (
            <li
              key={note.id}
              className="group rounded-md border border-border bg-surface-subtle/40 px-2.5 py-2"
            >
              {editingId === note.id ? (
                <div className="space-y-1.5">
                  <Textarea
                    value={editDraft}
                    onChange={(event) => setEditDraft(event.target.value)}
                    rows={3}
                    className="min-h-[64px] text-[13px]"
                    aria-label="Edit note"
                  />
                  <div className="flex justify-end gap-1.5">
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => {
                        setEditingId(null);
                        setEditDraft('');
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="xs"
                      variant="primary"
                      onClick={() => void saveEdit()}
                      disabled={!editDraft.trim()}
                    >
                      <Check />
                      Save
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-fg">
                      {note.content}
                    </p>
                    <p className="mt-1 text-[10px] text-fg-subtle">
                      {formatCompletedAt(note.updated_at)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => startEdit(note.id, note.content)}
                      className="rounded-sm p-1 text-fg-subtle transition-colors hover:bg-surface-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      aria-label="Edit note"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void extras.deleteNote(note.id)}
                      className="rounded-sm p-1 text-fg-subtle transition-colors hover:bg-danger-soft hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      aria-label="Delete note"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="space-y-1.5">
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Add a note…"
          aria-label="New note"
          rows={2}
          className="min-h-[52px] text-[13px]"
          maxLength={20_000}
        />
        <div className="flex justify-end">
          <Button
            size="xs"
            variant="secondary"
            onClick={() => void handleAdd()}
            disabled={!draft.trim() || adding}
          >
            <Plus />
            Add note
          </Button>
        </div>
      </div>
    </section>
  );
}
