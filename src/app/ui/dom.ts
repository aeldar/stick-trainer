// Shorthand for querySelector, used by every panel module.
// The element is asserted to exist: the ids are fixed in the page, and the wiring test guards them.
export const $ = <E extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): E => root.querySelector<E>(selector)!;
