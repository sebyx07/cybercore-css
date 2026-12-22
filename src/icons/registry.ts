/**
 * Cyber Icons Registry
 * Maps icon names to their SVG definitions
 *
 * All icons are loaded from individual definition files in ./defs/
 * which include all variants (outline, solid, duotone, glitch).
 */

import type { IconDefinition, IconRegistry } from './types';
import { buildRegistry } from './defs';
import { hasOwn } from './own';

/**
 * Master icon registry - built from defs/ definitions
 */
export const icons: IconRegistry = buildRegistry();

/**
 * Get all registered icon names
 */
export function getRegisteredIcons(): string[] {
  return Object.keys(icons);
}

/**
 * Check if an icon is registered
 */
export function isIconRegistered(name: string): boolean {
  return hasOwn(icons, name);
}

/**
 * Get icon definition by name
 */
export function getIconDefinition(name: string): IconDefinition | undefined {
  return isIconRegistered(name) ? icons[name] : undefined;
}

/**
 * Register a new icon (for runtime registration)
 */
export function registerIcon(definition: IconDefinition): void {
  // Not an assignment: that would make a definition named `__proto__` the prototype of the registry
  Object.defineProperty(icons, definition.name, {
    value: definition,
    configurable: true,
    enumerable: true,
    writable: true,
  });
}

/**
 * Get icons by category from registry
 */
export function getRegisteredByCategory(category: IconDefinition['category']): IconDefinition[] {
  return Object.values(icons).filter((icon) => icon.category === category);
}
