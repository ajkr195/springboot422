export class SpringPaginator {
  /**
   * @param {Object} options
   * @param {HTMLElement|string} options.container - Target mount element or selector
   * @param {string} options.url - Spring REST endpoint URL
   * @param {function(Object): void} options.onData - Callback receiving Spring Page JSON
   * @param {function(Error): void} [options.onError] - Error callback
   * @param {function(boolean): void} [options.onLoading] - Loading state callback
   * @param {number} [options.pageSize=10] - Initial page size
   * @param {number[]} [options.pageSizeOptions=[10, 20, 50]] - Page size choices
   * @param {number} [options.maxPageButtons=5] - Max sliding page buttons (excluding page 1)
   * @param {Object} [options.paramNames] - Customizable Spring query parameter names
   * @param {Object} [options.sort] - Initial sort config { field: 'id', direction: 'asc' | 'desc' }
   * @param {Object} [options.filters] - Initial filter key-value pairs { status: 'ACTIVE', q: '' }
   * @param {Array<{name: string, label: string, type?: 'text'|'select', placeholder?: string, options?: Array<{label: string, value: string}>}>} [options.filterControls]
   * @param {Object} [options.headers] - Extra fetch headers (e.g., Authorization)
   * @param {RequestCredentials} [options.credentials='same-origin']
   */
  constructor(options) {
    if (!options || !options.container || !options.url || typeof options.onData !== 'function') {
      throw new Error('SpringPaginator requires "container", "url", and "onData".');
    }

    this.container =
      typeof options.container === 'string'
        ? document.querySelector(options.container)
        : options.container;

    if (!this.container) {
      throw new Error('SpringPaginator container element was not found.');
    }

    this.url = options.url;
    this.onData = options.onData;
    this.onError = options.onError || ((err) => console.error('Pagination fetch error:', err));
    this.onLoading = options.onLoading || (() => {});

    this.paramNames = {
      page: 'page',
      size: 'size',
      sort: 'sort',
      direction: 'direction'
    };

    this.state = {
      page: 0,
      size: options.pageSize ?? 10,
      sort: { field: 'id', direction: 'asc' },
      filters: { ...(options.filters || {}) },
      totalPages: 0,
      totalElements: 0,
      numberOfElements: 0,
      first: true,
      last: true,
      loading: false
    };

    this.pageSizeOptions = options.pageSizeOptions || [10, 20, 50];
    this.maxPageButtons = Math.max(1, options.maxPageButtons ?? 5);
    this.filterControls = options.filterControls || [];
    this.headers = options.headers || {};
    this.credentials = options.credentials || 'same-origin';

    this._abortController = null;
    this._sortHeaderContainer = null;
    this._sortHeaderClickHandler = null;

    this._buildSkeleton();
    this._bindEvents();
  }

  _buildSkeleton() {
    this.container.innerHTML = '';
    this.root = document.createElement('div');
    this.root.className = 'pg-wrapper';

    this.toolbarEl = document.createElement('div');
    this.toolbarEl.className = 'pg-toolbar';

    this.filtersEl = document.createElement('div');
    this.filtersEl.className = 'pg-controls-group';

    this.sizeEl = document.createElement('div');
    this.sizeEl.className = 'pg-controls-group';

    this._renderFilterControls();
    this._renderPageSizeControl();

    if (this.filterControls.length > 0) {
      this.toolbarEl.appendChild(this.filtersEl);
    }
    if (this.pageSizeOptions.length > 0) {
      this.toolbarEl.appendChild(this.sizeEl);
    }

    this.barEl = document.createElement('div');
    this.barEl.className = 'pg-bar';

    this.infoEl = document.createElement('div');
    this.infoEl.className = 'pg-info';

    this.navEl = document.createElement('nav');
    this.navEl.className = 'pg-nav';
    this.navEl.setAttribute('aria-label', 'Pagination');

    this.barEl.append(this.infoEl, this.navEl);

    if (this.toolbarEl.children.length > 0) {
      this.root.appendChild(this.toolbarEl);
    }
    this.root.appendChild(this.barEl);
    this.container.appendChild(this.root);
  }

  _renderFilterControls() {
    this.filtersEl.innerHTML = '';

    this.filterControls.forEach((ctrl) => {
      const value = this.state.filters[ctrl.name] ?? '';

      if (ctrl.type === 'select') {
        const label = document.createElement('label');
        label.className = 'pg-label';
        label.textContent = ctrl.label;

        const select = document.createElement('select');
        select.className = 'pg-select';
        select.dataset.filterName = ctrl.name;

        (ctrl.options || []).forEach((opt) => {
          const optionEl = document.createElement('option');
          optionEl.value = opt.value;
          optionEl.textContent = opt.label;
          if (String(opt.value) === String(value)) {
            optionEl.selected = true;
          }
          select.appendChild(optionEl);
        });

        label.appendChild(select);
        this.filtersEl.appendChild(label);
      } else {
        const input = document.createElement('input');
        input.type = ctrl.type || 'text';
        input.className = 'pg-input';
        input.dataset.filterName = ctrl.name;
        input.value = value;
        input.placeholder = ctrl.placeholder || ctrl.label;
        input.setAttribute('aria-label', ctrl.label);
        this.filtersEl.appendChild(input);
      }
    });
  }

  _renderPageSizeControl() {
    this.sizeEl.innerHTML = '';

    if (this.pageSizeOptions.length > 0) {
      const sizeLabel = document.createElement('label');
      sizeLabel.className = 'pg-label';
      sizeLabel.textContent = 'Per page';

      const sizeSelect = document.createElement('select');
      sizeSelect.className = 'pg-select';
      sizeSelect.dataset.role = 'size';

      this.pageSizeOptions.forEach((sz) => {
        const optionEl = document.createElement('option');
        optionEl.value = String(sz);
        optionEl.textContent = String(sz);
        if (Number(this.state.size) === Number(sz)) {
          optionEl.selected = true;
        }
        sizeSelect.appendChild(optionEl);
      });

      sizeLabel.appendChild(sizeSelect);
      this.sizeEl.appendChild(sizeLabel);
    }
  }

  _bindEvents() {
    let debounceTimer = null;

    this.filtersEl.addEventListener('input', (e) => {
      const target = e.target;
      if (!target.dataset.filterName || target.tagName === 'SELECT') return;

      const key = target.dataset.filterName;
      const val = target.value;

      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        this.setFilters({ [key]: val }, true);
      }, 250);
    });

    this.filtersEl.addEventListener('change', (e) => {
      const target = e.target;
      if (!target.dataset.filterName) return;
      this.setFilters({ [target.dataset.filterName]: target.value }, true);
    });

    this.sizeEl.addEventListener('change', (e) => {
      const target = e.target;
      if (target.dataset.role === 'size') {
        this.setPageSize(Number(target.value), true);
      }
    });

    this.navEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-page]');
      if (!btn || btn.disabled) return;
      const targetPage = Number(btn.dataset.page);
      if (!Number.isNaN(targetPage)) {
        this.goToPage(targetPage);
      }
    });
  }

  /**
   * Binds clickable table headers (`th[data-sort-field]`) to toggle sort direction.
   * @param {HTMLElement} containerEl - Table or `<thead>` element containing sortable `<th>` cells
   */
  bindSortHeaders(containerEl) {
    if (!containerEl) return;

    if (this._sortHeaderContainer && this._sortHeaderClickHandler) {
      this._sortHeaderContainer.removeEventListener('click', this._sortHeaderClickHandler);
    }

    this._sortHeaderContainer = containerEl;
    this._sortHeaderClickHandler = (e) => {
      const th = e.target.closest('th[data-sort-field]');
      if (!th) return;

      const field = th.dataset.sortField;
      if (!field) return;

      const currentField = this.state.sort?.field;
      const currentDir = (this.state.sort?.direction || 'asc').toLowerCase();
      const nextDirection =
        currentField === field && currentDir === 'asc' ? 'desc' : 'asc';

      this.setSort(field, nextDirection, true);
    };

    this._sortHeaderContainer.addEventListener('click', this._sortHeaderClickHandler);
    this.updateSortHeaders();
  }

  /**
   * Updates `aria-sort` and sort indicator classes on bound `th[data-sort-field]` elements.
   */
  updateSortHeaders() {
    if (!this._sortHeaderContainer) return;

    const activeField = this.state.sort?.field;
    const activeDir = (this.state.sort?.direction || 'asc').toLowerCase();

    this._sortHeaderContainer.querySelectorAll('th[data-sort-field]').forEach((th) => {
      const isSorted = th.dataset.sortField === activeField;
      th.classList.remove('is-sorted-asc', 'is-sorted-desc');

      if (isSorted) {
        th.setAttribute('aria-sort', activeDir === 'desc' ? 'descending' : 'ascending');
        th.classList.add(activeDir === 'desc' ? 'is-sorted-desc' : 'is-sorted-asc');
      } else {
        th.setAttribute('aria-sort', 'none');
      }
    });
  }

  buildQueryString(pageOverride) {
    const params = new URLSearchParams();
    const pageToRequest = pageOverride !== undefined ? pageOverride : this.state.page;

    params.set(this.paramNames.page, String(pageToRequest));
    params.set(this.paramNames.size, String(this.state.size));

    if (this.state.sort && this.state.sort.field) {
      const dir = (this.state.sort.direction || 'asc').toLowerCase();
      if (this.paramNames.direction) {
        params.set(this.paramNames.sort, this.state.sort.field);
        params.set(this.paramNames.direction, dir);
      } else {
        params.set(
          this.paramNames.sort,
          `${this.state.sort.field}${this.paramNames.sortDirectionSeparator}${dir}`
        );
      }
    }

    Object.entries(this.state.filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        params.set(key, String(val).trim());
      }
    });

    return params.toString();
  }

  async fetch(pageOverride) {
    if (pageOverride !== undefined) {
      this.state.page = Math.max(0, pageOverride);
    }

    if (this._abortController) {
      this._abortController.abort();
    }
    this._abortController = new AbortController();

    this._setLoading(true);

    const qs = this.buildQueryString(this.state.page);
    const separator = this.url.includes('?') ? '&' : '?';
    const fullUrl = `${this.url}${separator}${qs}`;

    try {
      const response = await fetch(fullUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...this.headers
        },
        credentials: this.credentials,
        signal: this._abortController.signal
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      this.state.page = typeof data.number === 'number' ? data.number : this.state.page;
      this.state.size = typeof data.size === 'number' ? data.size : this.state.size;
      this.state.totalPages = typeof data.totalPages === 'number' ? data.totalPages : 0;
      this.state.totalElements = typeof data.totalElements === 'number' ? data.totalElements : 0;
      this.state.numberOfElements = Array.isArray(data.content) ? data.content.length : 0;
      this.state.first = Boolean(data.first);
      this.state.last = Boolean(data.last);

      this._renderPagination();
      this.updateSortHeaders();
      this.onData(data);
      return data;
    } catch (err) {
      if (err.name === 'AbortError') return null;
      this.onError(err);
      return null;
    } finally {
      this._setLoading(false);
    }
  }

  _setLoading(isLoading) {
    this.state.loading = isLoading;
    this.root.classList.toggle('pg-loading', isLoading);
    this.onLoading(isLoading);
  }

  goToPage(pageIndex) {
    const clamped = Math.max(0, Math.min(pageIndex, Math.max(0, this.state.totalPages - 1)));
    return this.fetch(clamped);
  }

  setPageSize(newSize, resetPage = true) {
    this.state.size = newSize;
    return this.fetch(resetPage ? 0 : this.state.page);
  }

  setSort(field, direction = 'asc', resetPage = true) {
    this.state.sort = field ? { field, direction } : null;
    this.updateSortHeaders();
    return this.fetch(resetPage ? 0 : this.state.page);
  }

  setFilters(partialFilters, resetPage = true) {
    this.state.filters = {
      ...this.state.filters,
      ...partialFilters
    };
    return this.fetch(resetPage ? 0 : this.state.page);
  }

  resetFilters(resetPage = true) {
    this.state.filters = {};
    this._renderFilterControls();
    return this.fetch(resetPage ? 0 : this.state.page);
  }

  _computePageWindow() {
    const total = this.state.totalPages;
    const current = this.state.page;

    if (total <= 0) return [];

    if (total <= this.maxPageButtons + 1) {
      return Array.from({ length: total }, (_, i) => i);
    }

    const pages = new Set([0]);
    const windowSize = this.maxPageButtons;
    const half = Math.floor(windowSize / 2);

    let start = Math.max(1, current - half);
    let end = start + windowSize - 1;

    if (end >= total - 1) {
      end = total - 2;
      start = Math.max(1, end - windowSize + 1);
    }

    for (let i = start; i <= end; i++) {
      pages.add(i);
    }

    pages.add(total - 1);

    return Array.from(pages).sort((a, b) => a - b);
  }

  _renderPagination() {
    const { page, size, totalPages, totalElements, numberOfElements } = this.state;

    if (totalElements === 0) {
      this.infoEl.textContent = 'Showing 0 results';
    } else {
      const startItem = page * size + 1;
      const endItem = page * size + numberOfElements;
      this.infoEl.textContent = `Showing ${startItem}–${endItem} of ${totalElements} (Page ${page + 1} of ${Math.max(1, totalPages)})`;
    }

    this.navEl.innerHTML = '';

    const isFirst = totalPages <= 1 || page <= 0;
    const isLast = totalPages <= 1 || page >= totalPages - 1;

    this.navEl.appendChild(this._createBtn('« First', 0, isFirst, false, 'First page'));
    this.navEl.appendChild(this._createBtn('‹ Prev', page - 1, isFirst, false, 'Previous page'));

    if (totalPages > 0) {
      const visibleIndices = this._computePageWindow();
      let prevRendered = null;

      visibleIndices.forEach((idx) => {
        if (prevRendered !== null && idx - prevRendered > 1) {
          const dots = document.createElement('span');
          dots.className = 'pg-ellipsis';
          dots.textContent = '…';
          dots.setAttribute('aria-hidden', 'true');
          this.navEl.appendChild(dots);
        }

        const isActive = idx === page;
        const btn = this._createBtn(
          String(idx + 1),
          idx,
          false,
          isActive,
          `Page ${idx + 1}`,
          isActive
        );
        this.navEl.appendChild(btn);
        prevRendered = idx;
      });
    }

    this.navEl.appendChild(this._createBtn('Next ›', page + 1, isLast, false, 'Next page'));
    this.navEl.appendChild(
      this._createBtn('Last »', Math.max(0, totalPages - 1), isLast, false, 'Last page')
    );
  }

  _createBtn(label, pageIndex, disabled, isActive, ariaLabel, isCurrent = false) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pg-btn${isActive ? ' is-active' : ''}`;
    btn.textContent = label;
    btn.dataset.page = String(pageIndex);
    btn.disabled = disabled;
    if (ariaLabel) btn.setAttribute('aria-label', ariaLabel);
    if (isCurrent) btn.setAttribute('aria-current', 'page');
    return btn;
  }
}