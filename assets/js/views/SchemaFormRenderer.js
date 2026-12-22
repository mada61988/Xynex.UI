/**
 * SchemaFormRenderer.js
 * Pure view helper for rendering and collecting schema-driven forms.
 * Zero API calls. Escapes all template interpolations.
 * Sets values strictly via DOM properties (.value, .checked).
 */

import { escapeHtml } from '../utils/sanitize.js';
import { BRAND_FORM_LABELS } from '../config/brandFormLabels.js';

export class SchemaFormRenderer {
  /**
   * Generates HTML markup for a given JSON schema.
   * Does NOT embed dynamic user values into value="..." or innerHTML.
   *
   * @param {object} schema - JSON schema object
   * @param {object} [values={}] - Initial values to determine array row counts
   * @param {object} [options={}] - Options { idPrefix, labels }
   * @returns {string} HTML string
   */
  static render(schema, values = {}, { idPrefix = 'schema-form', labels = BRAND_FORM_LABELS } = {}) {
    if (!schema || schema.type !== 'object' || !schema.properties) {
      return '';
    }

    return this._renderObjectProperties(schema, values, {
      idPrefix,
      labels,
      currentPath: ''
    });
  }

  /**
   * Populates form inputs from a values object using DOM properties (.value, .checked).
   *
   * @param {HTMLElement} formEl - The form or container element
   * @param {object} schema - JSON schema object
   * @param {object} [values={}] - Values to set
   * @param {object} [options={}] - Options { idPrefix }
   */
  static populate(formEl, schema, values = {}, { idPrefix = 'schema-form' } = {}) {
    if (!formEl || !schema || schema.type !== 'object' || !schema.properties) {
      return;
    }

    this._populateObject(formEl, schema, values, '');
  }

  /**
   * Collects data from the form element strictly adhering to the schema.
   * Trims strings, drops empty optional strings/objects, parses integers,
   * captures booleans, and respects DOM order.
   *
   * @param {HTMLElement} formEl - Form or container DOM element
   * @param {object} schema - JSON schema definition
   * @returns {object} Clean data payload
   */
  static collect(formEl, schema) {
    if (!formEl || !schema || schema.type !== 'object' || !schema.properties) {
      return {};
    }

    return this._collectObject(formEl, schema, '');
  }

  /**
   * Binds repeater Add/Remove buttons and live character counters within a container.
   * Safe to call multiple times or on persistent roots using dataset.bound.
   *
   * @param {HTMLElement} containerEl - Container hosting schema forms
   * @param {object} [options={}] - Callbacks { onChange }
   */
  static bindEvents(containerEl, { onChange } = {}) {
    if (!containerEl) return;

    if (containerEl.dataset.schemaBound) return;
    containerEl.dataset.schemaBound = '1';

    // Click delegation for Repeater Add/Remove buttons
    containerEl.addEventListener('click', (e) => {
      // 1. Add Array String Item (e.g. shipping.regions)
      const addArrayBtn = e.target.closest('.btn-add-array-item');
      if (addArrayBtn) {
        e.preventDefault();
        const arrayContainer = addArrayBtn.closest('.array-string-container');
        if (arrayContainer) {
          this._handleAddArrayStringItem(arrayContainer);
          if (typeof onChange === 'function') onChange();
        }
        return;
      }

      // 2. Remove Array String Item
      const removeArrayBtn = e.target.closest('.btn-remove-array-item');
      if (removeArrayBtn) {
        e.preventDefault();
        const row = removeArrayBtn.closest('.array-string-row');
        const arrayContainer = removeArrayBtn.closest('.array-string-container');
        if (row && arrayContainer) {
          this._handleRemoveArrayStringItem(arrayContainer, row);
          if (typeof onChange === 'function') onChange();
        }
        return;
      }

      // 3. Add Object Repeater Item (e.g. faqs)
      const addRepeaterBtn = e.target.closest('.btn-add-repeater-item');
      if (addRepeaterBtn) {
        e.preventDefault();
        const repeaterContainer = addRepeaterBtn.closest('.array-object-container');
        if (repeaterContainer) {
          this._handleAddRepeaterItem(repeaterContainer);
          if (typeof onChange === 'function') onChange();
        }
        return;
      }

      // 4. Remove Object Repeater Item
      const removeRepeaterBtn = e.target.closest('.btn-remove-repeater-item');
      if (removeRepeaterBtn) {
        e.preventDefault();
        const card = removeRepeaterBtn.closest('.repeater-card');
        const repeaterContainer = removeRepeaterBtn.closest('.array-object-container');
        if (card && repeaterContainer) {
          this._handleRemoveRepeaterItem(repeaterContainer, card);
          if (typeof onChange === 'function') onChange();
        }
      }
    });

    // Input delegation for live character counters
    containerEl.addEventListener('input', (e) => {
      const target = e.target;
      if (target.matches('input[maxlength], textarea[maxlength]')) {
        this.updateCharCounter(target);
      }
      if (typeof onChange === 'function') {
        onChange(e);
      }
    });

    // Change delegation for selects, checkboxes, radios
    containerEl.addEventListener('change', (e) => {
      if (typeof onChange === 'function') {
        onChange(e);
      }
    });
  }

  // =========================================================================
  // INTERNAL RENDER METHODS
  // =========================================================================

  static _renderObjectProperties(schema, values, context) {
    const { idPrefix, labels, currentPath } = context;
    const requiredKeys = Array.isArray(schema.required) ? schema.required : [];

    let html = '';

    for (const [key, propSchema] of Object.entries(schema.properties)) {
      const fullPath = currentPath ? `${currentPath}.${key}` : key;
      const isRequired = requiredKeys.includes(key);
      const val = values ? values[key] : undefined;

      html += this._renderField(propSchema, val, {
        idPrefix,
        labels,
        key,
        path: fullPath,
        isRequired
      });
    }

    return html;
  }

  static _renderField(propSchema, value, { idPrefix, labels, key, path, isRequired }) {
    const labelInfo = this._resolveLabelInfo(path, propSchema, labels, key);
    const id = `${idPrefix}-${path.replace(/\./g, '-')}`;

    // 1. Object (Fieldset with legend, recursive)
    if (propSchema.type === 'object') {
      const innerHtml = this._renderObjectProperties(propSchema, value || {}, {
        idPrefix,
        labels,
        currentPath: path
      });

      return `
        <fieldset class="p-4 sm:p-5 rounded-2xl bg-[#222630]/30 border border-white/10 space-y-4" data-object-path="${escapeHtml(path)}">
          <legend class="px-2.5 py-1 rounded-lg bg-[#222630] border border-white/10 text-xs font-heading font-bold text-white uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
            <span>${escapeHtml(labelInfo.label)}</span>
            ${isRequired ? '<span class="text-rose-400 font-bold">*</span>' : ''}
          </legend>
          ${labelInfo.help ? `<p class="text-xs text-syncora-slate -mt-2 font-sans">${escapeHtml(labelInfo.help)}</p>` : ''}
          <div class="space-y-4 pt-1">
            ${innerHtml}
          </div>
        </fieldset>
      `;
    }

    // 2. Array of string enum with uniqueItems (Checkbox Group, e.g. payment.methods)
    if (propSchema.type === 'array' && propSchema.items?.enum) {
      const options = propSchema.items.enum;
      return `
        <div class="space-y-2" data-path-group="${escapeHtml(path)}">
          <label class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver">
            ${escapeHtml(labelInfo.label)} ${isRequired ? '<span class="text-rose-400 font-bold">*</span>' : ''}
          </label>
          ${labelInfo.help ? `<p class="text-xs text-syncora-slate font-sans mb-2">${escapeHtml(labelInfo.help)}</p>` : ''}
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1" id="${escapeHtml(id)}-group">
            ${options.map(opt => {
              const optId = `${id}-${opt}`;
              const optLabel = labelInfo.options?.[opt] || this._humanize(opt);
              return `
                <label for="${escapeHtml(optId)}" class="flex items-center gap-3 p-3 rounded-xl bg-[#222630]/60 border border-white/5 hover:border-white/15 cursor-pointer transition select-none">
                  <input 
                    type="checkbox" 
                    id="${escapeHtml(optId)}" 
                    name="${escapeHtml(path)}" 
                    value="${escapeHtml(opt)}" 
                    data-path="${escapeHtml(path)}" 
                    class="w-4 h-4 rounded bg-[#1A1D24] border border-white/20 text-[#FF6B1A] focus:ring-[#FF6B1A] focus:ring-offset-0 cursor-pointer"
                  >
                  <span class="text-xs text-white font-medium font-sans">${escapeHtml(optLabel)}</span>
                </label>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    // 3. Array of string (List with Add/Remove buttons, e.g. shipping.regions)
    if (propSchema.type === 'array' && propSchema.items?.type === 'string') {
      const minItems = propSchema.minItems !== undefined ? propSchema.minItems : 0;
      const maxItems = propSchema.maxItems !== undefined ? propSchema.maxItems : 50;
      const initialCount = Array.isArray(value) && value.length > 0 ? value.length : Math.max(minItems, 1);

      let rowsHtml = '';
      for (let i = 0; i < initialCount; i++) {
        const rowId = `${id}-${i}`;
        const rowPath = `${path}.${i}`;
        rowsHtml += `
          <div class="flex items-center gap-2 array-string-row" data-index="${i}">
            <input 
              type="text" 
              id="${escapeHtml(rowId)}" 
              data-path="${escapeHtml(rowPath)}" 
              dir="auto" 
              ${propSchema.items.maxLength ? `maxlength="${propSchema.items.maxLength}"` : ''}
              placeholder="${escapeHtml(labelInfo.placeholder || 'e.g. Region name')}" 
              class="flex-1 bg-[#222630] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-syncora-slate focus:outline-none focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] transition shadow-inner font-sans"
            >
            <button 
              type="button" 
              class="btn-remove-array-item w-9 h-9 rounded-xl bg-[#222630] hover:bg-rose-500/20 text-syncora-slate hover:text-rose-400 border border-white/10 hover:border-rose-500/30 transition flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed" 
              title="Remove"
              ${initialCount <= minItems ? 'disabled' : ''}
            >
              <i class="fa-solid fa-trash-can text-xs"></i>
            </button>
          </div>
        `;
      }

      return `
        <div 
          class="array-string-container space-y-2.5" 
          data-array-path="${escapeHtml(path)}" 
          data-max-items="${maxItems}" 
          data-min-items="${minItems}"
          data-id-prefix="${escapeHtml(idPrefix)}"
          data-placeholder="${escapeHtml(labelInfo.placeholder || 'e.g. Region name')}"
          ${propSchema.items.maxLength ? `data-item-maxlength="${propSchema.items.maxLength}"` : ''}
        >
          <div class="flex items-center justify-between">
            <label class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver">
              ${escapeHtml(labelInfo.label)} ${isRequired ? '<span class="text-rose-400 font-bold">*</span>' : ''}
            </label>
            <span class="text-[11px] font-mono text-syncora-slate array-count-badge">
              (${initialCount} / ${maxItems})
            </span>
          </div>
          ${labelInfo.help ? `<p class="text-xs text-syncora-slate font-sans">${escapeHtml(labelInfo.help)}</p>` : ''}
          <div class="array-string-items space-y-2 pt-1">
            ${rowsHtml}
          </div>
          <div>
            <button 
              type="button" 
              class="btn-add-array-item inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#222630] hover:bg-[#2A2E3B] text-xs font-semibold text-syncora-silver hover:text-white border border-white/10 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              ${initialCount >= maxItems ? 'disabled' : ''}
            >
              <i class="fa-solid fa-plus text-[10px]"></i>
              <span>Add ${escapeHtml(labelInfo.singular || 'Item')}</span>
            </button>
          </div>
        </div>
      `;
    }

    // 4. Array of object (Repeater, e.g. faqs)
    if (propSchema.type === 'array' && propSchema.items?.type === 'object') {
      const maxItems = propSchema.maxItems !== undefined ? propSchema.maxItems : 15;
      const initialCount = Array.isArray(value) ? value.length : 0;

      let cardsHtml = '';
      for (let i = 0; i < initialCount; i++) {
        cardsHtml += this._renderRepeaterCardHtml(propSchema.items, value[i] || {}, {
          idPrefix,
          labels,
          parentPath: path,
          index: i
        });
      }

      return `
        <div 
          class="array-object-container space-y-3" 
          data-repeater-path="${escapeHtml(path)}" 
          data-max-items="${maxItems}"
          data-id-prefix="${escapeHtml(idPrefix)}"
        >
          <div class="flex items-center justify-between pb-1">
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver">
                ${escapeHtml(labelInfo.label)} ${isRequired ? '<span class="text-rose-400 font-bold">*</span>' : ''}
              </label>
              ${labelInfo.help ? `<p class="text-xs text-syncora-slate font-sans mt-0.5">${escapeHtml(labelInfo.help)}</p>` : ''}
            </div>
            <span class="text-[11px] font-mono text-syncora-slate repeater-count-badge">
              (${initialCount} / ${maxItems})
            </span>
          </div>
          <div class="array-object-items space-y-3">
            ${cardsHtml}
          </div>
          <div>
            <button 
              type="button" 
              class="btn-add-repeater-item inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#222630] hover:bg-[#2A2E3B] text-xs font-semibold text-syncora-silver hover:text-white border border-white/10 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              ${initialCount >= maxItems ? 'disabled' : ''}
            >
              <i class="fa-solid fa-plus text-xs text-[#FF6B1A]"></i>
              <span>Add FAQ Question</span>
            </button>
          </div>
        </div>
      `;
    }

    // 5. String Enum (Select dropdown)
    if (propSchema.type === 'string' && propSchema.enum) {
      return `
        <div>
          <label for="${escapeHtml(id)}" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver mb-2">
            ${escapeHtml(labelInfo.label)} ${isRequired ? '<span class="text-rose-400 font-bold">*</span>' : ''}
          </label>
          <div class="relative">
            <select 
              id="${escapeHtml(id)}" 
              data-path="${escapeHtml(path)}" 
              class="w-full bg-[#222630] border border-white/10 rounded-xl px-4 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] transition appearance-none cursor-pointer shadow-inner font-sans"
            >
              <option value="" disabled selected>Select an option...</option>
              ${propSchema.enum.map(opt => {
                const optText = labelInfo.options?.[opt] || this._humanize(opt);
                return `<option value="${escapeHtml(opt)}">${escapeHtml(optText)}</option>`;
              }).join('')}
            </select>
            <div class="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-syncora-slate">
              <i class="fa-solid fa-chevron-down text-xs"></i>
            </div>
          </div>
          ${labelInfo.help ? `<p class="text-[11px] text-syncora-slate mt-1.5 font-sans">${escapeHtml(labelInfo.help)}</p>` : ''}
        </div>
      `;
    }

    // 6. Boolean (Toggle Checkbox)
    if (propSchema.type === 'boolean') {
      return `
        <div class="p-3.5 rounded-xl bg-[#222630]/40 border border-white/5 flex items-center justify-between gap-4">
          <div>
            <label for="${escapeHtml(id)}" class="block text-xs font-semibold text-white font-sans cursor-pointer">
              ${escapeHtml(labelInfo.label)} ${isRequired ? '<span class="text-rose-400 font-bold">*</span>' : ''}
            </label>
            ${labelInfo.help ? `<p class="text-[11px] text-syncora-slate mt-0.5 font-sans">${escapeHtml(labelInfo.help)}</p>` : ''}
          </div>
          <label class="relative inline-flex items-center cursor-pointer select-none shrink-0">
            <input 
              type="checkbox" 
              id="${escapeHtml(id)}" 
              data-path="${escapeHtml(path)}" 
              class="sr-only peer"
            >
            <div class="w-11 h-6 bg-[#1A1D24] peer-focus:outline-none border border-white/10 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#FF6B1A] peer-checked:border-[#FF6B1A]"></div>
          </label>
        </div>
      `;
    }

    // 7. Integer (Number input with min/max)
    if (propSchema.type === 'integer') {
      const minAttr = propSchema.minimum !== undefined ? `min="${propSchema.minimum}"` : '';
      const maxAttr = propSchema.maximum !== undefined ? `max="${propSchema.maximum}"` : '';

      return `
        <div>
          <label for="${escapeHtml(id)}" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver mb-2">
            ${escapeHtml(labelInfo.label)} ${isRequired ? '<span class="text-rose-400 font-bold">*</span>' : ''}
          </label>
          <input 
            type="number" 
            id="${escapeHtml(id)}" 
            data-path="${escapeHtml(path)}" 
            ${minAttr} 
            ${maxAttr}
            placeholder="${escapeHtml(labelInfo.placeholder || '')}"
            class="w-full bg-[#222630] border border-white/10 rounded-xl px-4 py-3 text-xs sm:text-sm text-white placeholder-syncora-slate focus:outline-none focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] transition shadow-inner font-mono"
          >
          ${labelInfo.help ? `<p class="text-[11px] text-syncora-slate mt-1.5 font-sans">${escapeHtml(labelInfo.help)}</p>` : ''}
        </div>
      `;
    }

    // 8. String: Textarea when maxLength > 200; input otherwise
    if (propSchema.type === 'string') {
      const isTextarea = propSchema.maxLength && propSchema.maxLength > 200;
      const maxLenAttr = propSchema.maxLength ? `maxlength="${propSchema.maxLength}"` : '';

      let counterHtml = '';
      if (propSchema.maxLength) {
        counterHtml = `
          <span class="char-counter text-[10px] font-mono text-syncora-slate shrink-0 ml-auto" data-counter-for="${escapeHtml(id)}">
            <span class="current-chars">0</span>/${propSchema.maxLength}
          </span>
        `;
      }

      if (isTextarea) {
        return `
          <div>
            <div class="flex items-center justify-between mb-2">
              <label for="${escapeHtml(id)}" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver">
                ${escapeHtml(labelInfo.label)} ${isRequired ? '<span class="text-rose-400 font-bold">*</span>' : ''}
              </label>
              ${counterHtml}
            </div>
            <textarea 
              id="${escapeHtml(id)}" 
              data-path="${escapeHtml(path)}" 
              dir="auto" 
              rows="3" 
              ${maxLenAttr}
              placeholder="${escapeHtml(labelInfo.placeholder || '')}"
              class="w-full bg-[#222630] border border-white/10 rounded-xl px-4 py-3 text-xs sm:text-sm text-white placeholder-syncora-slate focus:outline-none focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] transition shadow-inner font-sans resize-y"
            ></textarea>
            ${labelInfo.help ? `<p class="text-[11px] text-syncora-slate mt-1.5 font-sans">${escapeHtml(labelInfo.help)}</p>` : ''}
          </div>
        `;
      }

      // Regular string input
      return `
        <div>
          <div class="flex items-center justify-between mb-2">
            <label for="${escapeHtml(id)}" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver">
              ${escapeHtml(labelInfo.label)} ${isRequired ? '<span class="text-rose-400 font-bold">*</span>' : ''}
            </label>
            ${counterHtml}
          </div>
          <input 
            type="text" 
            id="${escapeHtml(id)}" 
            data-path="${escapeHtml(path)}" 
            dir="auto" 
            ${maxLenAttr}
            placeholder="${escapeHtml(labelInfo.placeholder || '')}"
            class="w-full bg-[#222630] border border-white/10 rounded-xl px-4 py-3 text-xs sm:text-sm text-white placeholder-syncora-slate focus:outline-none focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] transition shadow-inner font-sans"
          >
          ${labelInfo.help ? `<p class="text-[11px] text-syncora-slate mt-1.5 font-sans">${escapeHtml(labelInfo.help)}</p>` : ''}
        </div>
      `;
    }

    return '';
  }

  static _renderRepeaterCardHtml(itemSchema, itemValue, { idPrefix, labels, parentPath, index }) {
    const requiredKeys = Array.isArray(itemSchema.required) ? itemSchema.required : [];
    let innerFieldsHtml = '';

    for (const [subKey, subSchema] of Object.entries(itemSchema.properties)) {
      const fullPath = `${parentPath}.${index}.${subKey}`;
      const isRequired = requiredKeys.includes(subKey);
      const subVal = itemValue ? itemValue[subKey] : undefined;

      innerFieldsHtml += this._renderField(subSchema, subVal, {
        idPrefix,
        labels,
        key: subKey,
        path: fullPath,
        isRequired
      });
    }

    return `
      <div class="repeater-card p-4 rounded-2xl bg-[#222630]/50 border border-white/10 space-y-3.5 relative" data-index="${index}">
        <div class="flex items-center justify-between pb-2 border-b border-white/5">
          <span class="text-xs font-semibold text-syncora-silver flex items-center gap-2 font-heading">
            <i class="fa-solid fa-circle-question text-[#FF6B1A] text-xs"></i>
            <span>FAQ Item #${index + 1}</span>
          </span>
          <button 
            type="button" 
            class="btn-remove-repeater-item text-xs text-syncora-slate hover:text-rose-400 transition cursor-pointer flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-rose-500/10" 
            title="Remove FAQ"
          >
            <i class="fa-solid fa-trash-can text-xs"></i>
            <span>Remove</span>
          </button>
        </div>
        <div class="space-y-3">
          ${innerFieldsHtml}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // INTERNAL POPULATE METHODS (Setting values via DOM properties)
  // =========================================================================

  static _populateObject(formEl, schema, values, currentPath) {
    if (!values || typeof values !== 'object') return;

    for (const [key, propSchema] of Object.entries(schema.properties)) {
      const fullPath = currentPath ? `${currentPath}.${key}` : key;
      const val = values[key];

      if (propSchema.type === 'object') {
        this._populateObject(formEl, propSchema, val || {}, fullPath);
      } else if (propSchema.type === 'array' && propSchema.items?.enum) {
        // Array of string enum (Checkbox group)
        const checkedList = Array.isArray(val) ? val : [];
        const checkboxes = formEl.querySelectorAll(`input[type="checkbox"][data-path="${fullPath}"]`);
        checkboxes.forEach(cb => {
          cb.checked = checkedList.includes(cb.value);
        });
      } else if (propSchema.type === 'array' && propSchema.items?.type === 'string') {
        // Array of strings (shipping.regions)
        const arr = Array.isArray(val) ? val : [];
        arr.forEach((strVal, idx) => {
          const input = formEl.querySelector(`input[data-path="${fullPath}.${idx}"]`);
          if (input) {
            input.value = String(strVal || '');
            this.updateCharCounter(input);
          }
        });
      } else if (propSchema.type === 'array' && propSchema.items?.type === 'object') {
        // Array of objects (faqs)
        const arr = Array.isArray(val) ? val : [];
        arr.forEach((objVal, idx) => {
          this._populateObject(formEl, propSchema.items, objVal || {}, `${fullPath}.${idx}`);
        });
      } else if (propSchema.type === 'boolean') {
        const input = formEl.querySelector(`input[type="checkbox"][data-path="${fullPath}"]`);
        if (input) {
          input.checked = Boolean(val);
        }
      } else if (propSchema.type === 'integer') {
        const input = formEl.querySelector(`input[data-path="${fullPath}"]`);
        if (input) {
          input.value = val !== undefined && val !== null ? String(val) : '';
        }
      } else if (propSchema.type === 'string') {
        const el = formEl.querySelector(`[data-path="${fullPath}"]`);
        if (el) {
          el.value = val !== undefined && val !== null ? String(val) : '';
          this.updateCharCounter(el);
        }
      }
    }
  }

  // =========================================================================
  // INTERNAL COLLECT METHODS
  // =========================================================================

  static _collectObject(formEl, schema, currentPath) {
    const result = {};
    const requiredKeys = Array.isArray(schema.required) ? schema.required : [];

    for (const [key, propSchema] of Object.entries(schema.properties)) {
      const fullPath = currentPath ? `${currentPath}.${key}` : key;
      const isRequired = requiredKeys.includes(key);

      if (propSchema.type === 'object') {
        const nested = this._collectObject(formEl, propSchema, fullPath);
        // Drops empty optional objects
        const hasKeys = Object.keys(nested).length > 0;
        if (hasKeys || isRequired) {
          result[key] = nested;
        }
      } else if (propSchema.type === 'array') {
        if (propSchema.items?.enum) {
          // Checkbox group
          const checkboxes = formEl.querySelectorAll(`input[type="checkbox"][data-path="${fullPath}"]`);
          const checkedVals = Array.from(checkboxes)
            .filter(cb => cb.checked)
            .map(cb => cb.value);

          if (checkedVals.length > 0 || isRequired) {
            result[key] = checkedVals;
          }
        } else if (propSchema.items?.type === 'string') {
          // Array of strings (in DOM order)
          const inputs = formEl.querySelectorAll(`input[data-path^="${fullPath}."]`);
          const values = Array.from(inputs)
            .map(inp => inp.value.trim())
            .filter(v => v.length > 0);

          if (values.length > 0 || isRequired) {
            result[key] = values;
          }
        } else if (propSchema.items?.type === 'object') {
          // Array of objects (repeater)
          const cards = formEl.querySelectorAll(`[data-repeater-path="${fullPath}"] .repeater-card`);
          const items = [];
          cards.forEach((card, idx) => {
            const itemObj = this._collectObject(card, propSchema.items, `${fullPath}.${idx}`);
            // Keep if at least one field is filled, or if both empty drop
            const hasData = Object.values(itemObj).some(v => typeof v === 'string' && v.trim().length > 0);
            if (hasData) {
              items.push(itemObj);
            }
          });

          if (items.length > 0 || isRequired) {
            result[key] = items;
          }
        }
      } else if (propSchema.type === 'string') {
        const el = formEl.querySelector(`[data-path="${fullPath}"]`);
        const trimmed = el ? el.value.trim() : '';
        // Drops empty optional strings
        if (trimmed.length > 0 || isRequired) {
          result[key] = trimmed;
        }
      } else if (propSchema.type === 'integer') {
        const el = formEl.querySelector(`input[data-path="${fullPath}"]`);
        const raw = el ? el.value.trim() : '';
        if (raw !== '') {
          const parsed = parseInt(raw, 10);
          result[key] = isNaN(parsed) ? undefined : parsed;
        } else if (isRequired) {
          result[key] = undefined;
        }
      } else if (propSchema.type === 'boolean') {
        const el = formEl.querySelector(`input[type="checkbox"][data-path="${fullPath}"]`);
        result[key] = el ? Boolean(el.checked) : false;
      }
    }

    return result;
  }

  // =========================================================================
  // DYNAMIC REPEATER ACTIONS (Add/Remove and Re-indexing)
  // =========================================================================

  static _handleAddArrayStringItem(container) {
    const maxItems = parseInt(container.dataset.maxItems, 10) || 50;
    const minItems = parseInt(container.dataset.minItems, 10) || 0;
    const arrayPath = container.dataset.arrayPath;
    const idPrefix = container.dataset.idPrefix || 'schema-form';
    const placeholder = container.dataset.placeholder || '';
    const maxLenAttr = container.dataset.itemMaxlength ? `maxlength="${container.dataset.itemMaxlength}"` : '';

    const itemsWrapper = container.querySelector('.array-string-items');
    if (!itemsWrapper) return;

    const rows = itemsWrapper.querySelectorAll('.array-string-row');
    if (rows.length >= maxItems) return;

    const newIndex = rows.length;
    const rowId = `${idPrefix}-${arrayPath.replace(/\./g, '-')}-${newIndex}`;
    const rowPath = `${arrayPath}.${newIndex}`;

    const newRow = document.createElement('div');
    newRow.className = 'flex items-center gap-2 array-string-row';
    newRow.dataset.index = String(newIndex);
    newRow.innerHTML = `
      <input 
        type="text" 
        id="${escapeHtml(rowId)}" 
        data-path="${escapeHtml(rowPath)}" 
        dir="auto" 
        ${maxLenAttr}
        placeholder="${escapeHtml(placeholder)}" 
        class="flex-1 bg-[#222630] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-syncora-slate focus:outline-none focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] transition shadow-inner font-sans"
      >
      <button 
        type="button" 
        class="btn-remove-array-item w-9 h-9 rounded-xl bg-[#222630] hover:bg-rose-500/20 text-syncora-slate hover:text-rose-400 border border-white/10 hover:border-rose-500/30 transition flex items-center justify-center shrink-0 cursor-pointer" 
        title="Remove"
      >
        <i class="fa-solid fa-trash-can text-xs"></i>
      </button>
    `;

    itemsWrapper.appendChild(newRow);
    this._reindexArrayStrings(container);

    const input = newRow.querySelector('input');
    if (input) input.focus();
  }

  static _handleRemoveArrayStringItem(container, row) {
    const minItems = parseInt(container.dataset.minItems, 10) || 0;
    const itemsWrapper = container.querySelector('.array-string-items');
    if (!itemsWrapper) return;

    const rows = itemsWrapper.querySelectorAll('.array-string-row');
    if (rows.length <= minItems) return;

    row.remove();
    this._reindexArrayStrings(container);
  }

  static _reindexArrayStrings(container) {
    const arrayPath = container.dataset.arrayPath;
    const idPrefix = container.dataset.idPrefix || 'schema-form';
    const minItems = parseInt(container.dataset.minItems, 10) || 0;
    const maxItems = parseInt(container.dataset.maxItems, 10) || 50;

    const itemsWrapper = container.querySelector('.array-string-items');
    if (!itemsWrapper) return;

    const rows = itemsWrapper.querySelectorAll('.array-string-row');
    rows.forEach((row, idx) => {
      row.dataset.index = String(idx);
      const input = row.querySelector('input');
      if (input) {
        input.id = `${idPrefix}-${arrayPath.replace(/\./g, '-')}-${idx}`;
        input.dataset.path = `${arrayPath}.${idx}`;
      }
      const removeBtn = row.querySelector('.btn-remove-array-item');
      if (removeBtn) {
        removeBtn.disabled = rows.length <= minItems;
      }
    });

    const addBtn = container.querySelector('.btn-add-array-item');
    if (addBtn) {
      addBtn.disabled = rows.length >= maxItems;
    }

    const badge = container.querySelector('.array-count-badge');
    if (badge) {
      badge.textContent = `(${rows.length} / ${maxItems})`;
    }
  }

  static _handleAddRepeaterItem(container) {
    const maxItems = parseInt(container.dataset.maxItems, 10) || 15;
    const idPrefix = container.dataset.idPrefix || 'schema-form';
    const repeaterPath = container.dataset.repeaterPath;

    const itemsWrapper = container.querySelector('.array-object-items');
    if (!itemsWrapper) return;

    const cards = itemsWrapper.querySelectorAll('.repeater-card');
    if (cards.length >= maxItems) return;

    const newIndex = cards.length;
    // FAQ Schema: question (string max 200), answer (string max 500)
    const qPath = `${repeaterPath}.${newIndex}.question`;
    const aPath = `${repeaterPath}.${newIndex}.answer`;
    const qId = `${idPrefix}-${qPath.replace(/\./g, '-')}`;
    const aId = `${idPrefix}-${aPath.replace(/\./g, '-')}`;

    const newCard = document.createElement('div');
    newCard.className = 'repeater-card p-4 rounded-2xl bg-[#222630]/50 border border-white/10 space-y-3.5 relative';
    newCard.dataset.index = String(newIndex);
    newCard.innerHTML = `
      <div class="flex items-center justify-between pb-2 border-b border-white/5">
        <span class="text-xs font-semibold text-syncora-silver flex items-center gap-2 font-heading">
          <i class="fa-solid fa-circle-question text-[#FF6B1A] text-xs"></i>
          <span class="faq-card-title">FAQ Item #${newIndex + 1}</span>
        </span>
        <button 
          type="button" 
          class="btn-remove-repeater-item text-xs text-syncora-slate hover:text-rose-400 transition cursor-pointer flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-rose-500/10" 
          title="Remove FAQ"
        >
          <i class="fa-solid fa-trash-can text-xs"></i>
          <span>Remove</span>
        </button>
      </div>
      <div class="space-y-3">
        <div>
          <div class="flex items-center justify-between mb-2">
            <label for="${escapeHtml(qId)}" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver">
              Question <span class="text-rose-400 font-bold">*</span>
            </label>
            <span class="char-counter text-[10px] font-mono text-syncora-slate shrink-0 ml-auto" data-counter-for="${escapeHtml(qId)}">
              <span class="current-chars">0</span>/200
            </span>
          </div>
          <input 
            type="text" 
            id="${escapeHtml(qId)}" 
            data-path="${escapeHtml(qPath)}" 
            dir="auto" 
            maxlength="200" 
            placeholder="e.g. Do you offer international shipping?" 
            class="w-full bg-[#222630] border border-white/10 rounded-xl px-4 py-3 text-xs sm:text-sm text-white placeholder-syncora-slate focus:outline-none focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] transition shadow-inner font-sans"
          >
        </div>
        <div>
          <div class="flex items-center justify-between mb-2">
            <label for="${escapeHtml(aId)}" class="block text-xs font-semibold uppercase tracking-wider text-syncora-silver">
              Answer <span class="text-rose-400 font-bold">*</span>
            </label>
            <span class="char-counter text-[10px] font-mono text-syncora-slate shrink-0 ml-auto" data-counter-for="${escapeHtml(aId)}">
              <span class="current-chars">0</span>/500
            </span>
          </div>
          <textarea 
            id="${escapeHtml(aId)}" 
            data-path="${escapeHtml(aPath)}" 
            dir="auto" 
            rows="3" 
            maxlength="500" 
            placeholder="e.g. Currently we only ship within Egypt." 
            class="w-full bg-[#222630] border border-white/10 rounded-xl px-4 py-3 text-xs sm:text-sm text-white placeholder-syncora-slate focus:outline-none focus:border-[#FF6B1A] focus:ring-1 focus:ring-[#FF6B1A] transition shadow-inner font-sans resize-y"
          ></textarea>
        </div>
      </div>
    `;

    itemsWrapper.appendChild(newCard);
    this._reindexRepeaterCards(container);

    const firstInput = newCard.querySelector('input');
    if (firstInput) firstInput.focus();
  }

  static _handleRemoveRepeaterItem(container, card) {
    card.remove();
    this._reindexRepeaterCards(container);
  }

  static _reindexRepeaterCards(container) {
    const repeaterPath = container.dataset.repeaterPath;
    const idPrefix = container.dataset.idPrefix || 'schema-form';
    const maxItems = parseInt(container.dataset.maxItems, 10) || 15;

    const itemsWrapper = container.querySelector('.array-object-items');
    if (!itemsWrapper) return;

    const cards = itemsWrapper.querySelectorAll('.repeater-card');
    cards.forEach((card, idx) => {
      card.dataset.index = String(idx);
      const titleEl = card.querySelector('.faq-card-title');
      if (titleEl) titleEl.textContent = `FAQ Item #${idx + 1}`;

      const inputs = card.querySelectorAll('input, textarea');
      inputs.forEach(input => {
        const oldPath = input.dataset.path || '';
        const propName = oldPath.split('.').pop();
        const newPath = `${repeaterPath}.${idx}.${propName}`;
        const newId = `${idPrefix}-${newPath.replace(/\./g, '-')}`;

        input.dataset.path = newPath;
        input.id = newId;

        const counter = card.querySelector(`[data-counter-for]`);
        if (counter && counter.closest('div').contains(input)) {
          counter.dataset.counterFor = newId;
        }

        const label = card.querySelector(`label[for="${input.id}"]`);
        if (label) label.htmlFor = newId;
      });
    });

    const addBtn = container.querySelector('.btn-add-repeater-item');
    if (addBtn) {
      addBtn.disabled = cards.length >= maxItems;
    }

    const badge = container.querySelector('.repeater-count-badge');
    if (badge) {
      badge.textContent = `(${cards.length} / ${maxItems})`;
    }
  }

  static updateCharCounter(inputEl) {
    if (!inputEl || !inputEl.id) return;
    const counter = document.querySelector(`.char-counter[data-counter-for="${inputEl.id}"]`);
    if (!counter) return;

    const countSpan = counter.querySelector('.current-chars');
    if (countSpan) {
      const len = inputEl.value ? inputEl.value.length : 0;
      countSpan.textContent = String(len);

      const max = parseInt(inputEl.getAttribute('maxlength'), 10);
      if (max && len >= max) {
        counter.classList.add('text-amber-400');
        counter.classList.remove('text-syncora-slate');
      } else {
        counter.classList.remove('text-amber-400');
        counter.classList.add('text-syncora-slate');
      }
    }
  }

  // =========================================================================
  // LABEL RESOLVER HELPERS
  // =========================================================================

  static _resolveLabelInfo(path, propSchema, labels, key) {
    const config = labels?.[path];

    let label = '';
    let help = '';
    let placeholder = '';
    let options = null;
    let singular = '';

    if (propSchema.title) {
      label = propSchema.title;
    } else if (config) {
      if (typeof config === 'string') {
        label = config;
      } else if (typeof config === 'object') {
        label = config.label || this._humanize(key);
        help = config.help || '';
        placeholder = config.placeholder || '';
        options = config.options || null;
        singular = config.singular || '';
      }
    } else {
      label = this._humanize(key);
    }

    if (!help && propSchema.description) {
      help = propSchema.description;
    }

    return { label, help, placeholder, options, singular };
  }

  static _humanize(str) {
    if (!str) return '';
    return str
      .replace(/([A-Z])/g, ' $1')
      .replace(/[-_]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^./, c => c.toUpperCase());
  }
}
