// lib/filters/catalogueFilters.ts

export type CatalogueFilterState = {
  /**
   * key   -> tag_group.slug
   * value -> array of tag.slug
   *
   * example:
   * {
   *   color: ['white', 'black'],
   *   finish: ['polished'],
   *   usage: ['indoor']
   * }
   */
  [groupSlug: string]: string[];
};

/**
 * Toggle a tag inside a filter group
 */
export function toggleFilterTag(
  state: CatalogueFilterState,
  groupSlug: string,
  tagSlug: string
): CatalogueFilterState {
  const groupTags = state[groupSlug] ?? [];

  const exists = groupTags.includes(tagSlug);

  return {
    ...state,
    [groupSlug]: exists
      ? groupTags.filter((t) => t !== tagSlug)
      : [...groupTags, tagSlug],
  };
}

/**
 * Remove all filters
 */
export function clearAllFilters(): CatalogueFilterState {
  return {};
}

/**
 * Convert filter state into flat list of tag slugs
 * Used for API queries
 */
export function flattenFilterTags(state: CatalogueFilterState): string[] {
  return Object.values(state).flat();
}

/**
 * Check if any filters are active
 */
export function hasActiveFilters(state: CatalogueFilterState): boolean {
  return Object.keys(state).length > 0;
}
