// Tree Viewer Application
class TreeViewer {
    constructor() {
        this.currentData = null;
        this.currentHierarchy = null;
        this.selectedItem = null;
        
        this.initializeEventListeners();
        this.loadClassificationSystems();
    }

    loadClassificationSystems() {
        // Load institutions system from JavaScript data
        if (typeof window.institutionsClassification !== 'undefined') {
            const institutionsData = window.institutionsClassification;
            
            window.classificationManager.systems['institutions'] = {
                data: institutionsData.data,
                hierarchy: this.buildHierarchyFromJS(institutionsData.data, institutionsData.meta),
                config: {
                    nameColumn: institutionsData.meta.nameColumn,
                    levelColumn: institutionsData.meta.levelColumn,
                    description: institutionsData.meta.description
                }
            };
            
            console.log('Institutions system loaded successfully from JS');
        } else {
            console.error('Institutions classification data not available');
            this.showError('Klassifikationsdaten nicht gefunden. Stellen Sie sicher, dass institutions_data.js geladen ist.');
        }
        
        // TODO: Load Wikidata system (will be implemented later)
        console.log('Classification systems loading completed');
        
        // Populate dropdown after loading systems
        this.populateDropdown();
    }

    initializeEventListeners() {
        const dropdown = document.getElementById('classification-dropdown');
        const searchInput = document.getElementById('search-input');
        
        dropdown.addEventListener('change', (e) => {
            this.handleSystemChange(e.target.value);
        });
        
        searchInput.addEventListener('input', (e) => {
            this.handleSearch(e.target.value);
        });
    }

    handleSystemChange(systemId) {
        if (!systemId) {
            this.clearView();
            return;
        }

        const success = window.classificationManager.setCurrentSystem(systemId);
        if (success) {
            const system = window.classificationManager.getCurrentSystem();
            this.currentData = system.data;
            this.currentHierarchy = system.hierarchy;
            
            this.updateUI(system);
            this.renderTree(this.currentHierarchy);
            this.enableSearch();
        }
    }

    updateUI(system) {
        const titleEl = document.getElementById('tree-title');
        const subtitleEl = document.getElementById('tree-subtitle');
        
        titleEl.textContent = this.getSystemDisplayName(window.classificationManager.currentSystem);
        subtitleEl.textContent = system.config.description || '';
    }

    populateDropdown() {
        const dropdown = document.getElementById('classification-dropdown');
        const systemIds = window.classificationManager.getAllSystemIds();
        
        // Clear existing options except the first one
        while (dropdown.children.length > 1) {
            dropdown.removeChild(dropdown.lastChild);
        }
        
        // Add options for each available system
        systemIds.forEach(systemId => {
            const option = document.createElement('option');
            option.value = systemId;
            option.textContent = this.getSystemDisplayName(systemId);
            dropdown.appendChild(option);
        });
    }

    getSystemDisplayName(systemId) {
        const names = {
            'institutions': 'Einrichtungsklassifikation',
            'wikidata': 'Wikidata-Klassifikation'
        };
        return names[systemId] || systemId;
    }

    enableSearch() {
        const searchInput = document.getElementById('search-input');
        searchInput.disabled = false;
        searchInput.placeholder = 'Suche in der Klassifikation...';
    }

    clearView() {
        const treeContainer = document.getElementById('tree-container');
        const detailContent = document.getElementById('detail-content');
        const searchInput = document.getElementById('search-input');
        const titleEl = document.getElementById('tree-title');
        const subtitleEl = document.getElementById('tree-subtitle');
        
        treeContainer.innerHTML = '<div class="empty-state"><p>Wählen Sie ein Klassifikationssystem aus dem Dropdown aus.</p></div>';
        detailContent.innerHTML = '<div class="empty-state"><p>Wählen Sie einen Einrichtungstyp aus der Liste aus.</p></div>';
        
        searchInput.disabled = true;
        searchInput.value = '';
        searchInput.placeholder = 'Suche...';
        
        titleEl.textContent = 'Klassifikationsbaum';
        subtitleEl.textContent = 'Wählen Sie ein Klassifikationssystem aus';
        
        this.currentData = null;
        this.currentHierarchy = null;
        this.selectedItem = null;
    }

    renderTree(hierarchy) {
        const container = document.getElementById('tree-container');
        container.innerHTML = '';
        
        if (!hierarchy || hierarchy.length === 0) {
            container.innerHTML = '<div class="empty-state"><p>Keine Daten verfügbar.</p></div>';
            return;
        }
        
        this.renderTreeItems(hierarchy, container);
        
        // Collapse all top-level items by default
        this.collapseAllByDefault();
    }

    renderTreeItems(items, container) {
        items.forEach(item => {
            const treeItem = this.createTreeItem(item);
            container.appendChild(treeItem);
            
            if (item.children && item.children.length > 0) {
                this.renderTreeItems(item.children, container);
            }
        });
    }

    createTreeItem(item) {
        const div = document.createElement('div');
        div.className = `tree-item level-${item.level}`;
        div.setAttribute('data-item-id', item.originalIndex);
        
        // Add expand/collapse functionality for items with children
        const hasChildren = item.children && item.children.length > 0;
        if (hasChildren) {
            // Add expand/collapse arrow (handled by CSS)
            div.classList.add('has-children');
        }
        
        div.textContent = item.name;
        
        div.addEventListener('click', (e) => {
            e.stopPropagation();
            
            // Handle expand/collapse for parent items
            if (hasChildren) {
                this.toggleExpand(div, item);
            }
            
            // Always show item details when clicked
            this.selectItem(item, div);
        });
        
        return div;
    }

    selectItem(item, element) {
        // Remove previous selection
        document.querySelectorAll('.tree-item').forEach(el => {
            el.classList.remove('selected');
        });
        
        // Add selection to clicked item
        element.classList.add('selected');
        
        // Update detail view
        this.selectedItem = item;
        this.updateDetailView(item);
    }

    updateDetailView(item) {
        const detailContent = document.getElementById('detail-content');
        detailContent.innerHTML = '';
        
        // Get all columns from the original data
        const allKeys = Object.keys(item).filter(key => 
            !['children', 'originalIndex', 'level', 'name'].includes(key)
        );
        
        // Create detail fields for each column
        allKeys.forEach(key => {
            const field = this.createDetailField(key, item[key]);
            detailContent.appendChild(field);
        });
    }

    createDetailField(label, value) {
        const field = document.createElement('div');
        field.className = 'detail-field';
        
        const labelEl = document.createElement('div');
        labelEl.className = 'detail-label';
        labelEl.textContent = this.formatFieldLabel(label);
        
        const valueEl = document.createElement('div');
        valueEl.className = 'detail-value';
        
        if (value && value.trim() !== '') {
            valueEl.textContent = value;
            
            // Highlight special fields
            if (label.includes('§') || label.toLowerCase().includes('ifsg')) {
                valueEl.classList.add('highlight');
            }
        } else {
            valueEl.textContent = 'Nicht angegeben';
            valueEl.classList.add('empty');
        }
        
        field.appendChild(labelEl);
        field.appendChild(valueEl);
        
        return field;
    }

    formatFieldLabel(key) {
        // Clean up field labels for better display
        const labelMappings = {
            'Beschreibung der Einrichtungstypen': 'Beschreibung',
            'Kommentar Jakob': 'Kommentar',
            'Level': 'Hierarchie-Ebene',
            '§23-Einrichtung': '§23 IfSG',
            '§33-Einrichtung': '§33 IfSG',
            '§35-Einrichtung': '§35 IfSG',
            '§36-Einrichtung': '§36 IfSG'
        };
        
        return labelMappings[key] || key;
    }

    handleSearch(searchTerm) {
        if (!this.currentData) return;
        
        const term = searchTerm.toLowerCase().trim();
        const system = window.classificationManager.getCurrentSystem();
        const nameColumn = system.config.nameColumn;
        
        if (term === '') {
            // Show full hierarchy
            this.renderTree(this.currentHierarchy);
        } else {
            // Filter items
            const filteredItems = this.currentData.filter(item => {
                const name = item[nameColumn] || '';
                const description = item['Beschreibung der Einrichtungstypen'] || '';
                return name.toLowerCase().includes(term) || 
                       description.toLowerCase().includes(term);
            });
            
            // Convert filtered items to flat list for display
            const flatHierarchy = filteredItems.map(item => ({
                ...item,
                level: parseInt(item[system.config.levelColumn]) || 0,
                name: item[nameColumn] || '',
                children: []
            }));
            
            this.renderTree(flatHierarchy);
        }
    }

    flattenHierarchy(hierarchy) {
        let result = [];
        hierarchy.forEach(item => {
            result.push(item);
            if (item.children && item.children.length > 0) {
                result = result.concat(this.flattenHierarchy(item.children));
            }
        });
        return result;
    }

    buildHierarchyFromJS(data, meta) {
        const items = data.map((row, index) => ({
            ...row,
            originalIndex: index,
            level: parseInt(row[meta.levelColumn]) || 0,
            name: row[meta.nameColumn] || `Unbenannt ${index}`,
            children: []
        }));

        const hierarchy = [];
        const stack = []; // Stack to keep track of parent nodes at each level

        items.forEach(item => {
            // Remove items from stack that are at same or deeper level
            while (stack.length > 0 && stack[stack.length - 1].level >= item.level) {
                stack.pop();
            }

            // If stack is empty, this is a root item
            if (stack.length === 0) {
                hierarchy.push(item);
            } else {
                // Add as child to the last item in stack
                stack[stack.length - 1].children.push(item);
            }

            // Add current item to stack
            stack.push(item);
        });

        return hierarchy;
    }

    toggleExpand(parentElement, parentItem) {
        const isCollapsed = parentElement.classList.contains('collapsed');
        
        if (isCollapsed) {
            // Expand: show all children
            parentElement.classList.remove('collapsed');
            this.showChildren(parentItem);
        } else {
            // Collapse: hide all children and their descendants
            parentElement.classList.add('collapsed');
            this.hideChildren(parentItem);
        }
    }

    showChildren(parentItem) {
        const container = document.getElementById('tree-container');
        const allItems = Array.from(container.querySelectorAll('.tree-item'));
        
        // Find children of this parent and show them
        parentItem.children.forEach(child => {
            const childElement = this.findItemElement(child.originalIndex);
            if (childElement) {
                childElement.classList.remove('hidden');
            }
        });
    }

    hideChildren(parentItem) {
        // Recursively hide all descendants
        const hideRecursive = (item) => {
            if (item.children) {
                item.children.forEach(child => {
                    const childElement = this.findItemElement(child.originalIndex);
                    if (childElement) {
                        childElement.classList.add('hidden');
                        // Also collapse the child if it was expanded
                        childElement.classList.add('collapsed');
                    }
                    hideRecursive(child);
                });
            }
        };
        
        hideRecursive(parentItem);
    }

    findItemElement(itemIndex) {
        return document.querySelector(`[data-item-id="${itemIndex}"]`);
    }

    collapseAllByDefault() {
        const container = document.getElementById('tree-container');
        const topLevelItems = container.querySelectorAll('.tree-item.level-0.has-children, .tree-item.level-1.has-children');
        
        topLevelItems.forEach(element => {
            // Add collapsed class to parent
            element.classList.add('collapsed');
            
            // Find the corresponding item data
            const itemIndex = element.getAttribute('data-item-id');
            const item = this.findItemByIndex(parseInt(itemIndex));
            
            if (item) {
                // Hide all children
                this.hideChildren(item);
            }
        });
    }

    findItemByIndex(index) {
        // Recursively search for item with given originalIndex
        const searchInHierarchy = (items) => {
            for (let item of items) {
                if (item.originalIndex === index) {
                    return item;
                }
                if (item.children && item.children.length > 0) {
                    const found = searchInHierarchy(item.children);
                    if (found) return found;
                }
            }
            return null;
        };
        
        return searchInHierarchy(this.currentHierarchy || []);
    }

    showError(message) {
        const treeContainer = document.getElementById('tree-container');
        treeContainer.innerHTML = `<div class="empty-state" style="color: #e53e3e;"><p>❌ ${message}</p></div>`;
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.treeViewer = new TreeViewer();
});