# Slots and allow lists

<GissenStatus />

A `slot` field lets a component hold other components. This is how you build containers, cards and columns.

<<< @/snippets/guides/slots/config.ts [gissen.config.ts]

`Container` accepts `Card` only. `Card` accepts anything. `Text` has no slot.

## The component renders a named slot

The slot name is the field name. A field called `children` needs `<slot name="children" />`.

<<< @/snippets/guides/slots/components/Container.vue [Container.vue]

<<< @/snippets/guides/slots/components/Card.vue [Card.vue]

- In the editor, Gissen adds a drop zone inside each named slot.
- In `GissenRender`, the slot receives the rendered children.
- Slot fields are not props. Do not declare them in `defineProps`.
- If the name in the template does not match the field name, the children do not appear.

## Allow lists

`allow` lists the component types that may go into a slot. Without it, any registered type is accepted.

- The editor does not let you drop another type into the slot.
- `validateData` rejects a document that has one. The error names the slot and lists the allowed types.
- `allow` names are checked at validation time, not when you write the config. A name that matches no component simply never matches.

## Matching the editor's wrappers

`GissenRender` puts a slot's children directly where your template's `<slot>` is. The editor canvas does not: it wraps the slot's content in `<div class="gissen-slot">`, and each child in its own `<div class="gissen-node">` (see [Wrapper elements](./editor#wrapper-elements)). A component whose layout depends on its slot's direct children, a flex or grid row with a gap, for example, lays out correctly in `GissenRender` and wrong in the editor, because the direct child there is `.gissen-slot`, not your components.

If that applies to you, style the wrapper classes to match your own layout, scoped with `:deep()`:

<<< @/snippets/guides/slots/wrapper-example.css [wrapper-example.css]

This works for layout that every child shares: the row, the gap, an equal share of the width. It does not work for a size one child sets for itself. In the editor, children of flex and grid containers do not control their own size. A `flex`, `width` or `grid-column` on your child component applies to an element inside `.gissen-node`, not to the item the container lays out. A column that sets its own width gets that width in `GissenRender` and an equal share in the editor. This is a known limitation.

[layouts-and-slots](https://github.com/gissen-dev/gissen/tree/main/examples/layouts-and-slots) has two components that need this (`Columns.vue`, `Column.vue`) and two that do not (`Card.vue`, `Text.vue`, both leaves with no slot of their own).

## Nesting

Children live in the parent's props, so the page is a tree. A card inside a container looks like this.

<<< @/snippets/guides/slots/tree.ts [tree.ts]

`createComponent` makes every slot an empty array, so you can fill it straight away. Each node needs a unique `id`. `createComponent` generates one. For trees you build another way, `ensureId` fills in missing ids.
