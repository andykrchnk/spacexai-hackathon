export type Component = { id: string; name: string; material: string };
export type Assembly = { name: string; groups: { name: string; components: Component[] }[] };
