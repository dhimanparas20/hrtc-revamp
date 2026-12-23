import { selectAll } from "css-select";
import type { AnyNode, Element, ParentNode } from "domhandler";
import { removeElement, textContent } from "domutils";
import { parseDocument } from "htmlparser2";

/** The few jQuery-style calls the parsers need, over HTML that HRTC sends. */
export class Nodes<T extends AnyNode = Element> {
  constructor(private readonly list: T[]) {}

  get length() {
    return this.list.length;
  }

  /** Matches below these nodes, in page order. */
  find(selector: string): Nodes {
    const found = this.list.flatMap((node) => selectAll<AnyNode, Element>(selector, node as unknown as ParentNode));
    return new Nodes([...new Set(found)]);
  }

  children(tag: string): Nodes {
    return new Nodes(this.list.flatMap((node) => ("children" in node ? node.children : [])
      .filter((c): c is Element => "name" in c && c.name === tag)));
  }

  first = () => new Nodes(this.list.slice(0, 1));
  last = () => new Nodes(this.list.slice(-1));
  toArray = () => this.list.map((node) => new Nodes([node]));
  text = () => textContent(this.list);

  /** Of the first node. */
  attr(name: string): string | undefined {
    const node = this.list[0];
    return node && "attribs" in node ? node.attribs[name] : undefined;
  }

  hasClass = (name: string) => (this.attr("class") ?? "").split(/\s+/).includes(name);

  remove(): void {
    this.list.forEach((node) => removeElement(node));
  }
}

export const load = (html: string) => new Nodes([parseDocument(html)]);
