'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useToast } from '@/components/ui/Toast';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Loading';
import { Modal } from '@/components/ui/Modal';
import { ReadOnlyNotice } from '@/components/ui/ReadOnlyNotice';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { categoryApi, flattenCategoryTree } from '@/lib/api/categories';
import { taxRateApi } from '@/lib/api/taxRates';
import { getErrorMessage } from '@/lib/api/index';
import { useCanManage } from '@/hooks/useCanManage';
import type { CategoryTreeNode, CreateCategoryData, TaxRateListItem } from '@/types';
import { Plus, FolderTree, Folder, Pencil, Trash2, ChevronRight, ChevronDown, FolderPlus } from 'lucide-react';

const MAX_DEPTH = 5; // keep in sync with MAX_CATEGORY_DEPTH in the API

type FormState = {
  name: string;
  code: string;
  parentCategoryId: string;
  color: string;
  defaultTaxRateId: string;
  sortOrder: string;
  visibleOnPos: boolean;
  isActive: boolean;
};

const emptyForm: FormState = {
  name: '', code: '', parentCategoryId: '', color: '', defaultTaxRateId: '', sortOrder: '0', visibleOnPos: true, isActive: true,
};

const countNodes = (nodes: CategoryTreeNode[]): number => nodes.reduce((n, c) => n + 1 + countNodes(c.children), 0);

const findNode = (nodes: CategoryTreeNode[], id: string): CategoryTreeNode | null => {
  for (const n of nodes) {
    if (n.id === id) return n;
    const hit = findNode(n.children, id);
    if (hit) return hit;
  }
  return null;
};

/** Height of the subtree rooted at node (1 for a leaf). */
const subtreeHeight = (n: CategoryTreeNode): number => 1 + Math.max(0, ...n.children.map(subtreeHeight));

export default function CategoriesPage() {
  const { success, error: showError } = useToast();
  const canManage = useCanManage('categories.manage');

  const [tree, setTree] = useState<CategoryTreeNode[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRateListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const [editing, setEditing] = useState<CategoryTreeNode | 'new' | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleting, setDeleting] = useState<CategoryTreeNode | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchTree = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await categoryApi.getTree();
      setTree(res.data?.categories ?? []);
    } catch (err) {
      showError('Failed to load categories', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  useEffect(() => { fetchTree(); }, [fetchTree]);

  // Tax rates are optional context for the form; failing to load them must not break the page.
  useEffect(() => {
    taxRateApi.getAll({ limit: 100, isActive: true }).then((r) => setTaxRates(r.data?.data ?? [])).catch(() => undefined);
  }, []);

  const editingNode = editing && editing !== 'new' ? editing : null;

  // Parent choices: everything except the node being edited and its descendants,
  // and nothing so deep that the moved subtree would exceed MAX_DEPTH.
  const parentOptions = useMemo(() => {
    const flat = flattenCategoryTree(tree, editingNode?.id);
    const height = editingNode ? subtreeHeight(editingNode) : 1;
    return flat.filter((o) => o.level + 1 + height <= MAX_DEPTH);
  }, [tree, editingNode]);

  const openCreate = (parentId = '') => {
    setForm({ ...emptyForm, parentCategoryId: parentId });
    setFormErrors({});
    setEditing('new');
  };

  const openEdit = (node: CategoryTreeNode) => {
    setForm({
      name: node.name, code: node.code ?? '', parentCategoryId: node.parentCategoryId ?? '', color: node.color ?? '',
      defaultTaxRateId: '', sortOrder: String(node.sortOrder), visibleOnPos: node.visibleOnPos, isActive: node.isActive,
    });
    setFormErrors({});
    setEditing(node);
    // defaultTaxRateId is not part of the tree payload — load the full record.
    categoryApi.getById(node.id).then((r) => {
      const c = r.data?.category;
      if (c) setForm((p) => ({ ...p, defaultTaxRateId: c.defaultTaxRateId ?? '' }));
    }).catch(() => undefined);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setForm((p) => ({ ...p, [name]: type === 'checkbox' ? checked : value }));
    if (formErrors[name]) setFormErrors((p) => { const n = { ...p }; delete n[name]; return n; });
  };

  const validate = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Category name is required';
    if (form.code && !/^[A-Za-z0-9_-]+$/.test(form.code)) e.code = 'Letters, numbers, hyphens and underscores only';
    if (form.color && !/^#[0-9a-fA-F]{6}$/.test(form.color)) e.color = 'Use a hex color like #FF9900';
    if (form.sortOrder && !/^\d+$/.test(form.sortOrder)) e.sortOrder = 'Whole number, 0 or more';
    return e;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const errors = validate();
    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    const payload: CreateCategoryData = {
      name: form.name.trim(),
      parentCategoryId: form.parentCategoryId || null,
      defaultTaxRateId: form.defaultTaxRateId || null,
      sortOrder: Number(form.sortOrder || 0),
      visibleOnPos: form.visibleOnPos,
      isActive: form.isActive,
    };
    if (form.code.trim()) payload.code = form.code.trim().toUpperCase();
    if (form.color.trim()) payload.color = form.color.trim();

    setIsSubmitting(true);
    try {
      if (editing === 'new') {
        await categoryApi.create(payload);
        success('Category created', `${payload.name} was added`);
      } else if (editingNode) {
        await categoryApi.update(editingNode.id, payload);
        success('Category updated', `${payload.name} was saved`);
      }
      setEditing(null);
      await fetchTree();
    } catch (err) {
      showError('Could not save category', getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      await categoryApi.delete(deleting.id);
      success('Category deleted', `${deleting.name} was removed`);
      setDeleting(null);
      await fetchTree();
    } catch (err) {
      // 409 when sub-categories or products still use it
      showError('Could not delete category', getErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const toggle = (id: string) =>
    setCollapsed((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const renderNode = (node: CategoryTreeNode): React.ReactNode => {
    const hasChildren = node.children.length > 0;
    const isCollapsed = collapsed.has(node.id);
    return (
      <li key={node.id}>
        <div
          className="flex items-center gap-2 py-2.5 pr-4 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors border-b border-neutral-100 dark:border-neutral-800"
          style={{ paddingLeft: `${node.level * 24 + 16}px` }}
        >
          {hasChildren ? (
            <button type="button" onClick={() => toggle(node.id)} aria-label={isCollapsed ? `Expand ${node.name}` : `Collapse ${node.name}`} aria-expanded={!isCollapsed}
              className="p-1 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700">
              {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          ) : <span className="w-6" />}
          <span className="h-3 w-3 rounded-full flex-shrink-0 border border-neutral-200" style={{ backgroundColor: node.color ?? 'transparent' }} aria-hidden="true" />
          <Folder className="h-4 w-4 text-neutral-400 flex-shrink-0" />
          <span className="font-medium text-neutral-900 dark:text-white truncate">{node.name}</span>
          {node.code && <span className="text-xs text-neutral-400">{node.code}</span>}
          <div className="ml-auto flex items-center gap-2">
            <Badge variant="secondary" size="sm">{node.productCount} products</Badge>
            {!node.visibleOnPos && <Badge variant="warning" size="sm">Hidden on POS</Badge>}
            {!node.isActive && <Badge variant="secondary" size="sm">Inactive</Badge>}
            {canManage && (
              <div className="inline-flex">
                {node.level + 1 < MAX_DEPTH && (
                  <Button variant="ghost" size="sm" aria-label={`Add sub-category to ${node.name}`} onClick={() => openCreate(node.id)}><FolderPlus className="h-4 w-4" /></Button>
                )}
                <Button variant="ghost" size="sm" aria-label={`Edit ${node.name}`} onClick={() => openEdit(node)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" aria-label={`Delete ${node.name}`} onClick={() => setDeleting(node)}><Trash2 className="h-4 w-4 text-error-500" /></Button>
              </div>
            )}
          </div>
        </div>
        {hasChildren && !isCollapsed && <ul>{node.children.map(renderNode)}</ul>}
      </li>
    );
  };

  const total = countNodes(tree);
  const deletingFull = deleting ? findNode(tree, deleting.id) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">Categories</h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">
            Organise products into a hierarchy{total > 0 && ` · ${total} categor${total === 1 ? 'y' : 'ies'}`}
          </p>
        </div>
        {canManage && <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openCreate()}>Add Category</Button>}
      </div>

      {!canManage && <ReadOnlyNotice what="categories" />}

      <Card>
        <CardContent padding="none">
          {isLoading ? (
            <div className="p-6"><TableSkeleton rows={5} columns={3} /></div>
          ) : tree.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
                <FolderTree className="h-6 w-6 text-neutral-400" />
              </div>
              <h3 className="text-lg font-medium text-neutral-900 dark:text-white">No categories yet</h3>
              <p className="mt-1 text-neutral-500">Create categories so products show up grouped at the till</p>
              {canManage && <Button className="mt-4" leftIcon={<Plus className="h-4 w-4" />} onClick={() => openCreate()}>Add Category</Button>}
            </div>
          ) : (
            <ul>{tree.map(renderNode)}</ul>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={editing !== null}
        onClose={() => !isSubmitting && setEditing(null)}
        title={editing === 'new' ? 'Add Category' : 'Edit Category'}
        size="md"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setEditing(null)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" form="category-form" isLoading={isSubmitting}>{editing === 'new' ? 'Create Category' : 'Save Changes'}</Button>
          </div>
        }
      >
        <form id="category-form" onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input label="Name *" name="name" value={form.name} onChange={handleChange} error={formErrors.name} />
          <Select label="Parent category" name="parentCategoryId" value={form.parentCategoryId} onChange={handleChange}
            helperText={`Nesting is limited to ${MAX_DEPTH} levels`}>
            <option value="">None (top level)</option>
            {parentOptions.map((o) => <option key={o.id} value={o.id}>{o.label}{o.isActive ? '' : ' (inactive)'}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Code" name="code" value={form.code} onChange={handleChange} error={formErrors.code} placeholder="e.g. BEV" />
            <Input label="Sort order" name="sortOrder" value={form.sortOrder} onChange={handleChange} error={formErrors.sortOrder} inputMode="numeric" />
            <Input label="Color" name="color" value={form.color} onChange={handleChange} error={formErrors.color} placeholder="#FF9900" />
            <Select label="Default tax rate" name="defaultTaxRateId" value={form.defaultTaxRateId} onChange={handleChange}
              helperText="Applies to products here and in sub-categories, unless a product has its own rate">
              <option value="">None</option>
              {taxRates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.ratePercent}%)</option>)}
            </Select>
          </div>
          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
              <input type="checkbox" name="visibleOnPos" checked={form.visibleOnPos} onChange={handleChange} /> Show on POS
            </label>
            <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
              <input type="checkbox" name="isActive" checked={form.isActive} onChange={handleChange} /> Active
            </label>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleting}
        title="Delete category?"
        description={
          <>
            This removes <strong>{deleting?.name}</strong>.
            {deletingFull && deletingFull.children.length > 0
              ? ' It has sub-categories, so it cannot be deleted until they are moved or removed.'
              : deletingFull && deletingFull.productCount > 0
              ? ` ${deletingFull.productCount} product(s) still use it and must be reassigned first.`
              : ''}
          </>
        }
        confirmLabel="Delete"
        destructive
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
