// CSV Loader Utility
class CSVLoader {
    static async loadCSV(filePath) {
        try {
            const response = await fetch(filePath);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const csvText = await response.text();
            return this.parseCSV(csvText);
        } catch (error) {
            console.error('Error loading CSV:', error);
            return null;
        }
    }

    static parseCSV(csvText) {
        const lines = csvText.split('\n');
        if (lines.length < 2) return [];

        // Parse header
        const headers = this.parseCSVLine(lines[0]);
        
        // Parse data rows
        const data = [];
        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line) {
                const values = this.parseCSVLine(line);
                if (values.length === headers.length) {
                    const row = {};
                    headers.forEach((header, index) => {
                        row[header] = values[index];
                    });
                    data.push(row);
                }
            }
        }
        
        return data;
    }

    static parseCSVLine(line) {
        const result = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            const nextChar = line[i + 1];
            
            if (char === '"' && !inQuotes) {
                inQuotes = true;
            } else if (char === '"' && inQuotes && nextChar === '"') {
                current += '"';
                i++; // Skip next quote
            } else if (char === '"' && inQuotes) {
                inQuotes = false;
            } else if (char === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }
        
        result.push(current.trim());
        return result;
    }

    static buildHierarchy(data, nameColumn = 'Einrichtungstypen mit IfSG-Bezug Infektionsschutzgesetz', levelColumn = 'Level') {
        if (!data || data.length === 0) return [];
        
        const items = data.map((row, index) => ({
            ...row,
            originalIndex: index,
            level: parseInt(row[levelColumn]) || 0,
            name: row[nameColumn] || `Unbenannt ${index}`,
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
}

// Classification System Manager
class ClassificationManager {
    constructor() {
        this.systems = {};
        this.currentSystem = null;
    }

    async loadSystem(systemId, filePath, config = {}) {
        console.log(`Loading system ${systemId} from ${filePath}`);
        const data = await CSVLoader.loadCSV(filePath);
        
        if (data) {
            const hierarchy = CSVLoader.buildHierarchy(
                data, 
                config.nameColumn, 
                config.levelColumn
            );
            
            this.systems[systemId] = {
                data: data,
                hierarchy: hierarchy,
                config: config
            };
            
            console.log(`Loaded ${systemId}:`, this.systems[systemId]);
            return true;
        }
        
        return false;
    }

    getSystem(systemId) {
        return this.systems[systemId];
    }

    getCurrentSystem() {
        return this.currentSystem ? this.systems[this.currentSystem] : null;
    }

    setCurrentSystem(systemId) {
        if (this.systems[systemId]) {
            this.currentSystem = systemId;
            return true;
        }
        return false;
    }

    getAllSystemIds() {
        return Object.keys(this.systems);
    }
}

// Global instance
window.classificationManager = new ClassificationManager();