import React, { useMemo, useRef, useState } from 'react';
import { Image as ImageIcon, Maximize2, Move, Plus, Trash2, X } from 'lucide-react';
import { LIFE_CATEGORIES } from '../constants/themes';
import { usePlanner } from '../context/PlannerContext';
import { makeId, uploadPlannerImage } from '../services/firestoreService';
import { LifeCategory, VisionBoard, VisionBoardItem } from '../types/planner';
import { ConfirmDialog } from './ConfirmDialog';

const CURATED_IMAGES = [
  {
    label: 'Wellness Sanctuary',
    url: '/src/assets/images/vision_wellness_sanctuary_1797153145452.jpg',
  },
  {
    label: 'Creative Studio',
    url: '/src/assets/images/vision_creative_career_1797153144933.jpg',
  },
  {
    label: 'Coastal Travel',
    url: '/src/assets/images/vision_travel_coastal_1797153146187.jpg',
  },
  {
    label: 'Morning Desk',
    url: '/src/assets/images/girlsplanning_desk_hero_1797153143890.jpg',
  },
];

export const VisionBoardView: React.FC = () => {
  const {
    account,
    activeYear,
    dataset,
    isDemoMode,
    user,
    upsertVisionBoard,
    removeVisionBoard,
  } = usePlanner();

  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<LifeCategory | 'All'>('All');
  const [newBoardTitle, setNewBoardTitle] = useState('');
  const [showNewBoardModal, setShowNewBoardModal] = useState(false);

  const [addingItem, setAddingItem] = useState(false);
  const [itemType, setItemType] = useState<VisionBoardItem['type']>('affirmation');
  const [itemTitle, setItemTitle] = useState('');
  const [itemContent, setItemContent] = useState('');
  const [itemImageUrl, setItemImageUrl] = useState(CURATED_IMAGES[0].url);
  const [itemCategory, setItemCategory] = useState<LifeCategory>('Lifestyle');
  const [itemGoalId, setItemGoalId] = useState('');
  const [itemTargetDate, setItemTargetDate] = useState('');
  const [uploading, setUploading] = useState(false);

  const [deleteBoardTarget, setDeleteBoardTarget] = useState<VisionBoard | null>(null);

  // Drag state
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [localItemsOverride, setLocalItemsOverride] = useState<VisionBoardItem[] | null>(null);

  const ownerId = account?.ownerId || user?.uid || 'demo_planner_user';
  const yearId = activeYear?.id || String(new Date().getFullYear());

  const activeBoard = useMemo(
    () =>
      dataset.visionBoards.find((b) => b.id === selectedBoardId) ||
      dataset.visionBoards[0] ||
      null,
    [dataset.visionBoards, selectedBoardId]
  );

  const displayedItems = useMemo(() => {
    const base = localItemsOverride || activeBoard?.items || [];
    if (categoryFilter === 'All') return base;
    return base.filter((item) => item.category === categoryFilter);
  }, [localItemsOverride, activeBoard?.items, categoryFilter]);

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoardTitle.trim()) return;
    const board: VisionBoard = {
      id: makeId('vb'),
      ownerId,
      yearId,
      title: newBoardTitle.trim(),
      description: `${activeYear?.year} visual inspiration`,
      items: [],
    };
    await upsertVisionBoard(board, true);
    setSelectedBoardId(board.id);
    setNewBoardTitle('');
    setShowNewBoardModal(false);
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    let targetBoard = activeBoard;
    let isNewBoard = false;

    if (!targetBoard) {
      targetBoard = {
        id: makeId('vb'),
        ownerId,
        yearId,
        title: `${activeYear?.year} Vision Board`,
        items: [],
      };
      isNewBoard = true;
    }

    const count = targetBoard.items.length;
    const newItem: VisionBoardItem = {
      id: makeId('vbi'),
      type: itemType,
      title: itemTitle.trim() || undefined,
      content: itemContent.trim() || 'Visualize your calmest, brightest year.',
      imageUrl: itemType === 'image' ? itemImageUrl : undefined,
      category: itemCategory,
      goalId: itemGoalId || undefined,
      targetDate: itemTargetDate || undefined,
      x: 24 + (count % 3) * 290,
      y: 24 + Math.floor(count / 3) * 260,
      width: 270,
      height: itemType === 'image' ? 280 : 190,
      color: itemType === 'affirmation' ? 'var(--gp-secondary)' : 'var(--gp-surface)',
    };

    const nextBoard: VisionBoard = {
      ...targetBoard,
      items: [...targetBoard.items, newItem].slice(0, 40),
    };
    await upsertVisionBoard(nextBoard, isNewBoard);
    setSelectedBoardId(nextBoard.id);
    setAddingItem(false);
    setItemTitle('');
    setItemContent('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      if (!isDemoMode && user) {
        const url = await uploadPlannerImage(user.uid, 'vision', file);
        setItemImageUrl(url);
      } else {
        const url = URL.createObjectURL(file);
        setItemImageUrl(url);
      }
    } finally {
      setUploading(false);
    }
  };

  const handlePointerDownCard = (e: React.PointerEvent, item: VisionBoardItem) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    setDraggingId(item.id);
    setDragOffset({
      x: e.clientX - rect.left - item.x,
      y: e.clientY - rect.top - item.y,
    });
    setLocalItemsOverride(activeBoard?.items || []);
  };

  const handlePointerMoveCanvas = (e: React.PointerEvent) => {
    if (!draggingId || !canvasRef.current || !localItemsOverride) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(rect.width - 180, Math.round(e.clientX - rect.left - dragOffset.x)));
    const ny = Math.max(0, Math.round(e.clientY - rect.top - dragOffset.y));
    setLocalItemsOverride((prev) =>
      prev ? prev.map((it) => (it.id === draggingId ? { ...it, x: nx, y: ny } : it)) : prev
    );
  };

  const handlePointerUpCanvas = async () => {
    if (!draggingId || !activeBoard || !localItemsOverride) {
      setDraggingId(null);
      return;
    }
    const updatedItems = localItemsOverride;
    setDraggingId(null);
    setLocalItemsOverride(null);
    await upsertVisionBoard({ ...activeBoard, items: updatedItems }, false);
  };

  const handleResizeItem = async (itemId: string, dw: number, dh: number) => {
    if (!activeBoard) return;
    const nextItems = activeBoard.items.map((it) =>
      it.id === itemId
        ? {
            ...it,
            width: Math.max(200, Math.min(520, it.width + dw)),
            height: Math.max(150, Math.min(460, it.height + dh)),
          }
        : it
    );
    await upsertVisionBoard({ ...activeBoard, items: nextItems }, false);
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!activeBoard) return;
    const nextItems = activeBoard.items.filter((it) => it.id !== itemId);
    await upsertVisionBoard({ ...activeBoard, items: nextItems }, false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Vision Board — {activeYear?.year}</h1>
          <p className="text-sm text-[var(--gp-muted)] mt-0.5">
            Drag, resize, and curate visual inspiration linked directly to your annual goals
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowNewBoardModal(true)}
            className="px-3.5 py-2 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-surface)] text-xs font-medium hover:bg-[var(--gp-secondary)]/50"
          >
            New Board
          </button>
          <button
            type="button"
            onClick={() => setAddingItem(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-white"
            style={{ backgroundColor: 'var(--gp-accent)' }}
          >
            <Plus className="h-4 w-4" />
            Add Vision Card
          </button>
        </div>
      </div>

      {/* Board Selector & Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {dataset.visionBoards.map((board) => (
            <div key={board.id} className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedBoardId(board.id)}
                className={`px-3.5 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                  activeBoard?.id === board.id
                    ? 'border-[var(--gp-accent)] bg-[var(--gp-secondary)]/60'
                    : 'border-[var(--gp-border)] bg-[var(--gp-surface)] text-[var(--gp-muted)]'
                }`}
              >
                {board.title}
              </button>
              {dataset.visionBoards.length > 1 && activeBoard?.id === board.id && (
                <button
                  type="button"
                  onClick={() => setDeleteBoardTarget(board)}
                  className="p-1.5 text-[var(--gp-muted)] hover:text-rose-600"
                  aria-label="Delete board"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as LifeCategory | 'All')}
          className="rounded-xl border border-[var(--gp-border)] bg-[var(--gp-surface)] px-3 py-2 text-xs"
        >
          <option value="All">All Categories</option>
          {LIFE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Interactive Board Canvas (Desktop drag/resize + Mobile stack) */}
      {!activeBoard || displayedItems.length === 0 ? (
        <div className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-12 text-center">
          <ImageIcon className="h-8 w-8 mx-auto text-[var(--gp-muted)]" />
          <h3 className="mt-3 font-display text-2xl font-semibold">
            Your {activeYear?.year} vision board awaits
          </h3>
          <p className="mt-1.5 text-sm text-[var(--gp-muted)]">
            Add inspiring photography, affirmations, or milestone quotes and drag them freely.
          </p>
          <button
            type="button"
            onClick={() => setAddingItem(true)}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium text-white"
            style={{ backgroundColor: 'var(--gp-accent)' }}
          >
            <Plus className="h-4 w-4" />
            Add First Vision Card
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Freeform Drag & Resize Canvas */}
          <div
            ref={canvasRef}
            onPointerMove={handlePointerMoveCanvas}
            onPointerUp={() => void handlePointerUpCanvas()}
            className="hidden lg:block relative min-h-[620px] rounded-3xl border border-[var(--gp-border)] bg-[var(--gp-surface)] overflow-auto p-6 select-none"
          >
            {displayedItems.map((item) => {
              const linkedGoal = dataset.goals.find((g) => g.id === item.goalId);
              return (
                <div
                  key={item.id}
                  style={{
                    left: `${item.x}px`,
                    top: `${item.y}px`,
                    width: `${item.width}px`,
                    height: `${item.height}px`,
                    backgroundColor:
                      item.type === 'affirmation'
                        ? 'var(--gp-secondary)'
                        : 'var(--gp-bg)',
                  }}
                  className="absolute rounded-2xl border border-[var(--gp-border)] shadow-sm overflow-hidden flex flex-col justify-between group"
                >
                  <div
                    onPointerDown={(e) => handlePointerDownCard(e, item)}
                    className="flex items-center justify-between px-3 py-2 border-b border-[var(--gp-border)]/70 cursor-grab active:cursor-grabbing bg-[var(--gp-surface)]/80"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--gp-muted)] truncate">
                      <Move className="h-3 w-3 shrink-0" />
                      {item.category}
                    </span>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => void handleResizeItem(item.id, 40, 30)}
                        className="p-1 text-[var(--gp-muted)] hover:text-[var(--gp-text)]"
                        title="Expand card"
                      >
                        <Maximize2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveItem(item.id)}
                        className="p-1 text-[var(--gp-muted)] hover:text-rose-600"
                        title="Remove card"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {item.type === 'image' && item.imageUrl && (
                    <div className="flex-1 min-h-0 overflow-hidden bg-[var(--gp-secondary)]">
                      <img
                        src={item.imageUrl}
                        alt={item.title || item.content}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover pointer-events-none"
                      />
                    </div>
                  )}

                  <div className="p-3.5">
                    {item.title && (
                      <h4 className="font-display text-lg font-semibold leading-snug">
                        {item.title}
                      </h4>
                    )}
                    <p
                      className={`text-xs leading-relaxed ${
                        item.type === 'quote' || item.type === 'affirmation'
                          ? 'font-editorial text-base italic'
                          : 'text-[var(--gp-muted)] mt-0.5'
                      }`}
                    >
                      {item.content}
                    </p>
                    {(linkedGoal || item.targetDate) && (
                      <p className="mt-2 text-[10px] text-[var(--gp-muted)] truncate">
                        {linkedGoal ? `Goal: ${linkedGoal.title}` : ''}
                        {linkedGoal && item.targetDate ? ' · ' : ''}
                        {item.targetDate ? `Target ${item.targetDate}` : ''}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile & Tablet Responsive Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:hidden">
            {displayedItems.map((item) => {
              const linkedGoal = dataset.goals.find((g) => g.id === item.goalId);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] overflow-hidden"
                >
                  {item.type === 'image' && item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.title || item.content}
                      referrerPolicy="no-referrer"
                      className="h-48 w-full object-cover"
                    />
                  )}
                  <div className="p-4">
                    <div className="flex items-center justify-between text-[11px] text-[var(--gp-muted)]">
                      <span>{item.category}</span>
                      <button
                        type="button"
                        onClick={() => void handleRemoveItem(item.id)}
                        className="text-rose-600"
                      >
                        Remove
                      </button>
                    </div>
                    {item.title && <h4 className="mt-1 font-display text-lg font-semibold">{item.title}</h4>}
                    <p className="mt-1 text-sm">{item.content}</p>
                    {linkedGoal && (
                      <p className="mt-2 text-xs text-[var(--gp-muted)]">Goal: {linkedGoal.title}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* New Board Modal */}
      {showNewBoardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 shadow-xl">
            <h2 className="font-display text-2xl font-semibold">Create Vision Board</h2>
            <form onSubmit={handleCreateBoard} className="mt-4 space-y-4">
              <input
                type="text"
                required
                value={newBoardTitle}
                onChange={(e) => setNewBoardTitle(e.target.value)}
                placeholder="e.g., Wellness & Travel Aesthetics"
                className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3.5 py-2.5 text-sm"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowNewBoardModal(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--gp-border)] text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--gp-accent)' }}
                >
                  Create Board
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Card Modal */}
      {addingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--gp-border)]">
              <h2 className="font-display text-2xl font-semibold">Add Vision Card</h2>
              <button
                type="button"
                onClick={() => setAddingItem(false)}
                className="p-1 text-[var(--gp-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddItem} className="mt-4 space-y-4">
              <div className="flex gap-1 p-1 rounded-xl bg-[var(--gp-secondary)]/50">
                {(['image', 'affirmation', 'quote', 'text'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setItemType(t)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-medium capitalize ${
                      itemType === t
                        ? 'bg-[var(--gp-surface)] text-[var(--gp-text)] shadow-xs'
                        : 'text-[var(--gp-muted)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {itemType === 'image' && (
                <div className="space-y-2.5">
                  <label className="block text-xs font-medium text-[var(--gp-muted)]">
                    Choose curated photo, upload, or paste URL
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {CURATED_IMAGES.map((img) => (
                      <button
                        key={img.url}
                        type="button"
                        onClick={() => setItemImageUrl(img.url)}
                        className={`rounded-xl overflow-hidden border-2 h-14 ${
                          itemImageUrl === img.url
                            ? 'border-[var(--gp-accent)]'
                            : 'border-transparent'
                        }`}
                      >
                        <img src={img.url} alt={img.label} className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={itemImageUrl}
                      onChange={(e) => setItemImageUrl(e.target.value)}
                      placeholder="Image URL..."
                      className="flex-1 rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                    />
                    <label className="px-3 py-2 rounded-xl border border-[var(--gp-border)] text-xs font-medium cursor-pointer">
                      {uploading ? 'Uploading...' : 'Upload'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleFileUpload(e)}
                      />
                    </label>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  Title (optional)
                </label>
                <input
                  type="text"
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                  {itemType === 'affirmation'
                    ? 'Affirmation'
                    : itemType === 'quote'
                      ? 'Motivational Quote'
                      : 'Caption or Note'}
                </label>
                <textarea
                  rows={2}
                  required
                  value={itemContent}
                  onChange={(e) => setItemContent(e.target.value)}
                  className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Category
                  </label>
                  <select
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value as LifeCategory)}
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  >
                    {LIFE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={itemTargetDate}
                    onChange={(e) => setItemTargetDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--gp-muted)] mb-1">
                    Link to Goal
                  </label>
                  <select
                    value={itemGoalId}
                    onChange={(e) => setItemGoalId(e.target.value)}
                    className="w-full rounded-xl border border-[var(--gp-border)] bg-[var(--gp-bg)] px-3 py-2 text-xs"
                  >
                    <option value="">None</option>
                    {dataset.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setAddingItem(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--gp-border)] text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--gp-accent)' }}
                >
                  Add Card
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteBoardTarget)}
        title="Delete vision board?"
        description={`Are you sure you want to delete "${deleteBoardTarget?.title}"?`}
        confirmLabel="Delete Board"
        onCancel={() => setDeleteBoardTarget(null)}
        onConfirm={() => {
          if (deleteBoardTarget) {
            void removeVisionBoard(deleteBoardTarget.id);
            setDeleteBoardTarget(null);
            setSelectedBoardId(null);
          }
        }}
      />
    </div>
  );
};
