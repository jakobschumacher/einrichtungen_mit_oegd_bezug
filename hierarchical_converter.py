#!/usr/bin/env python3
"""
Hierarchical CSV to JavaScript Converter
Converts CSV files to JavaScript format while preserving hierarchical structure
"""

import csv
import json
import sys
import os
from pathlib import Path

def clean_value(value):
    """Clean and prepare value for JavaScript"""
    if value is None:
        return ""
    
    # Convert to string and strip whitespace
    cleaned = str(value).strip()
    
    # Handle special characters and escaping
    cleaned = cleaned.replace('\\', '\\\\')  # Escape backslashes
    cleaned = cleaned.replace('"', '\\"')    # Escape quotes
    cleaned = cleaned.replace('\n', '\\n')   # Escape newlines
    cleaned = cleaned.replace('\r', '\\r')   # Escape carriage returns
    cleaned = cleaned.replace('\t', '\\t')   # Escape tabs
    
    return cleaned

def build_hierarchy(rows, level_column, name_column):
    """
    Build hierarchical structure from flat CSV data based on level column
    """
    hierarchy = []
    stack = []  # Stack to keep track of parent nodes
    
    print(f"Building hierarchy with {len(rows)} rows...")
    
    for i, row in enumerate(rows):
        # Get level, default to 0 if empty or invalid
        level_str = row.get(level_column, '0').strip()
        try:
            level = int(level_str) if level_str else 0
        except ValueError:
            print(f"Warning: Invalid level '{level_str}' at row {i+1}, using 0")
            level = 0
        
        # Create item with all data
        item = {
            'originalIndex': i,
            'level': level,
            'name': row.get(name_column, f'Unbenannt {i}'),
            'children': [],
            **row  # Include all original CSV data
        }
        
        # Remove items from stack that are at same or deeper level
        while stack and stack[-1]['level'] >= level:
            stack.pop()
        
        # If stack is empty, this is a root item
        if not stack:
            hierarchy.append(item)
        else:
            # Add as child to the last item in stack
            stack[-1]['children'].append(item)
        
        # Add current item to stack
        stack.append(item)
        
        if i % 20 == 0:  # Progress indicator
            print(f"  Processed {i+1}/{len(rows)} rows...")
    
    print(f"Hierarchy built: {len(hierarchy)} root nodes")
    return hierarchy

def count_items(hierarchy):
    """Count total items in hierarchy"""
    count = 0
    for item in hierarchy:
        count += 1
        if item.get('children'):
            count += count_items(item['children'])
    return count

def write_js_hierarchy(hierarchy, js_file, system_name, description, headers):
    """Write hierarchy to JavaScript file"""
    
    def write_item(item, indent=8):
        """Recursively write item to JavaScript"""
        spaces = ' ' * indent
        js_lines = [f"{spaces}{{"]
        
        # Write all properties except children first
        for key, value in item.items():
            if key != 'children':
                escaped_value = clean_value(value)
                js_lines.append(f'{spaces}    "{key}": "{escaped_value}",')
        
        # Write children if they exist
        if item.get('children'):
            js_lines.append(f'{spaces}    "children": [')
            for i, child in enumerate(item['children']):
                child_js = write_item(child, indent + 8)
                if i < len(item['children']) - 1:
                    child_js += ','
                js_lines.append(child_js)
            js_lines.append(f'{spaces}    ]')
        
        # Remove trailing comma from last property
        if js_lines[-1].endswith(','):
            js_lines[-1] = js_lines[-1][:-1]
        
        js_lines.append(f"{spaces}}}")
        return '\n'.join(js_lines)
    
    # Generate JavaScript content
    var_name = camel_case(system_name)
    js_content = f'''const {var_name}Classification = {{
    meta: {{
        name: "{system_name}",
        description: "{description}",
        nameColumn: "{headers[0] if headers else 'name'}",
        levelColumn: "Level",
        totalItems: {count_items(hierarchy)},
        columns: {json.dumps(headers, ensure_ascii=False, indent=8)}
    }},
    hierarchy: [
'''
    
    # Write hierarchy items
    for i, item in enumerate(hierarchy):
        item_js = write_item(item, 8)
        if i < len(hierarchy) - 1:
            item_js += ','
        js_content += item_js + '\n'
    
    js_content += '''    ]
};

// Flatten hierarchy for backwards compatibility
function flattenHierarchy(hierarchy) {
    let result = [];
    function flatten(items) {
        for (let item of items) {
            result.push(item);
            if (item.children && item.children.length > 0) {
                flatten(item.children);
            }
        }
    }
    flatten(hierarchy);
    return result;
}

// Add flat data for compatibility
''' + var_name + '''Classification.data = flattenHierarchy(''' + var_name + '''Classification.hierarchy);

// Make it available globally
if (typeof window !== 'undefined') {
    window.''' + var_name + '''Classification = ''' + var_name + '''Classification;
} else if (typeof module !== 'undefined' && module.exports) {
    module.exports = ''' + var_name + '''Classification;
}'''

    # Write to file
    with open(js_file, 'w', encoding='utf-8') as f:
        f.write(js_content)

def camel_case(string):
    """Convert string to camelCase for JavaScript variable names"""
    # Always return 'institutions' for consistent naming
    return "institutions"

def convert_csv_to_hierarchical_js(csv_file_path, js_file_path, system_name, description):
    """
    Convert CSV file to hierarchical JavaScript format
    """
    
    if not os.path.exists(csv_file_path):
        print(f"Error: CSV file not found: {csv_file_path}")
        return False
    
    try:
        # Read CSV file
        rows = []
        headers = []
        
        with open(csv_file_path, 'r', encoding='utf-8') as csvfile:
            # Detect delimiter
            sample = csvfile.read(1024)
            csvfile.seek(0)
            sniffer = csv.Sniffer()
            delimiter = sniffer.sniff(sample).delimiter
            
            print(f"Detected CSV delimiter: '{delimiter}'")
            
            # Read CSV with detected delimiter
            reader = csv.DictReader(csvfile, delimiter=delimiter)
            original_headers = reader.fieldnames
            
            if not original_headers:
                print("Error: No headers found in CSV file")
                return False
            
            # Filter out empty header names and find the actual data columns
            headers = [h for h in original_headers if h and h.strip()]
            print(f"Original headers: {original_headers}")
            print(f"Filtered headers ({len(headers)}): {headers}")
            
            # Find the main name column (first non-empty header with meaningful content)
            name_column = None
            for header in headers:
                if 'einrichtung' in header.lower() or 'typ' in header.lower() or 'name' in header.lower():
                    name_column = header
                    break
            
            if not name_column and headers:
                name_column = headers[0]
            
            print(f"Using name column: {name_column}")
            
            for row_num, row in enumerate(reader, 1):
                # Clean all values in the row, only keep non-empty columns
                clean_row = {}
                for key, value in row.items():
                    if key and key.strip() and key in headers:  # Only process valid headers
                        cleaned_value = clean_value(value)
                        clean_row[key] = cleaned_value
                
                # Only add rows with actual content in the name column
                if name_column and clean_row.get(name_column, '').strip():
                    rows.append(clean_row)
                    if len(rows) <= 5:  # Debug first few rows
                        print(f"  Row {len(rows)}: {clean_row.get(name_column, '')[:50]}...")
            
            print(f"Processed {len(rows)} data rows (skipped empty rows)")
            
            # Update headers to the filtered list
            if not rows:
                print("Error: No data rows found")
                return False
            
            print(f"Processed {len(rows)} data rows (skipped empty rows)")
        
        if not rows:
            print("Error: No data rows found")
            return False
        
        # Determine level column
        level_column = None
        level_patterns = ['Level', 'level', 'Ebene', 'Hierarchy']
        for pattern in level_patterns:
            if pattern in headers:
                level_column = pattern
                break
        
        if not level_column:
            print("Warning: Could not find level column, using 'Level'")
            level_column = "Level"
        
        print(f"Using level column: {level_column}")
        print(f"Using name column: {name_column}")
        
        # Build hierarchy
        hierarchy = build_hierarchy(rows, level_column, name_column)
        
        if not hierarchy:
            print("Error: Could not build hierarchy")
            return False
        
        # Write JavaScript file
        write_js_hierarchy(hierarchy, js_file_path, system_name, description, headers)
        
        # Update name column in metadata
        if name_column:
            # Re-read and update the nameColumn in the output
            with open(js_file_path, 'r', encoding='utf-8') as f:
                content = f.read()
            default_name_col = headers[0] if headers else 'name'
            content = content.replace(f'"nameColumn": "{default_name_col}"', 
                                    f'"nameColumn": "{name_column}"')
            with open(js_file_path, 'w', encoding='utf-8') as f:
                f.write(content)
        
        total_items = count_items(hierarchy)
        print(f"Successfully converted {csv_file_path} to {js_file_path}")
        print(f"Generated hierarchy with {total_items} items in {len(hierarchy)} root categories")
        
        # Verify no data loss
        if total_items != len(rows):
            print(f"WARNING: Item count mismatch! CSV had {len(rows)} rows, JS has {total_items} items")
        else:
            print("✓ All items preserved in conversion")
        
        return True
        
    except Exception as e:
        print(f"Error converting CSV to hierarchical JS: {e}")
        import traceback
        traceback.print_exc()
        return False

def main():
    """Main function for command line usage"""
    if len(sys.argv) < 3:
        print("Usage: python hierarchical_csv_to_js_converter.py <csv_file> <js_file> [system_name] [description]")
        print("\nExample:")
        print("python hierarchical_converter.py einrichtungen.csv institutions_data.js")
        return
    
    csv_file = sys.argv[1]
    js_file = sys.argv[2]
    system_name = sys.argv[3] if len(sys.argv) > 3 else "Classification"
    description = sys.argv[4] if len(sys.argv) > 4 else "Hierarchical classification system"
    
    print(f"Converting {csv_file} to {js_file}")
    print(f"System name: {system_name}")
    print(f"Description: {description}")
    print("-" * 60)
    
    success = convert_csv_to_hierarchical_js(csv_file, js_file, system_name, description)
    
    if success:
        print("-" * 60)
        print("✅ Hierarchical conversion completed successfully!")
        print(f"📁 Output file: {js_file}")
        print("📊 The hierarchy structure is preserved based on the Level column")
        print("🔄 Both hierarchical and flat data formats are available in the JS file")
    else:
        print("-" * 60)
        print("❌ Conversion failed!")
        sys.exit(1)

if __name__ == "__main__":
    main()