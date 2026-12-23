import cytoscape from 'cytoscape';
import { Maximize, Minus, Plus } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Walked } from '../lib/api';
import { prefersLessMotion } from '../lib/motion';
import { IconButton } from './ui';

const MAX_LABELS = 60; // more relation names than this cover each other
const MAX_MOVING = 300; // more nodes than this do not move smoothly
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)' as cytoscape.Css.TransitionTimingFunction;

export function GraphCanvas(props: {
  edges: Walked[];
  starts: string[];
  selected: string | null;
  colorOf: (relation: string) => string;
  onEdge: (id: string) => void;
  onNode: (id: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const graph = useRef<cytoscape.Core | null>(null);
  const { edges, starts, selected, colorOf, onEdge, onNode } = props;

  useEffect(() => {
    const nodes = new Set([...starts, ...edges.flatMap(({ edge }) => [edge.from_node, edge.to_node])]);
    const ink = '#0a0a0a';
    const cy = cytoscape({
      container: container.current,
      elements: [
        ...[...nodes].map((id) => ({ data: { id: `n${id}`, node: id }, classes: starts.includes(id) ? 'start' : '' })),
        ...edges.map(({ edge }) => ({
          data: {
            id: `e${edge.id}`,
            edge: edge.id,
            source: `n${edge.from_node}`,
            target: `n${edge.to_node}`,
            color: colorOf(edge.relation),
            label: edges.length <= MAX_LABELS ? edge.relation : '',
          },
        })),
      ],
      style: [
        {
          selector: 'node',
          style: {
            width: 14,
            height: 14,
            'background-color': '#fdfdfc',
            'border-width': 2,
            'border-color': ink,
            label: 'data(node)',
            'font-size': 11,
            color: ink,
            'text-valign': 'bottom',
            'text-margin-y': 5,
            'font-family': 'Geist Variable, system-ui, sans-serif',
            'transition-property': 'opacity, width, height',
            'transition-duration': 180,
            'overlay-opacity': 0,
          },
        },
        { selector: 'node.start', style: { width: 22, height: 22, 'background-color': ink } },
        {
          selector: 'edge',
          style: {
            width: 1.5,
            'line-color': 'data(color)',
            'target-arrow-color': 'data(color)',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.9,
            'curve-style': 'bezier',
            label: 'data(label)',
            'font-size': 10,
            color: '#5f6166',
            'text-background-color': '#f1f1ee',
            'text-background-opacity': 1,
            'text-background-padding': '3px',
            'text-background-shape': 'roundrectangle',
            'font-family': 'Geist Variable, system-ui, sans-serif',
            'transition-property': 'opacity, width',
            'transition-duration': 180,
            'overlay-opacity': 0,
          },
        },
        { selector: 'edge.chosen', style: { width: 4 } },
        { selector: '.away', style: { opacity: 0.15 } },
        { selector: 'node.near', style: { width: 18, height: 18 } },
        { selector: 'node.start.near', style: { width: 26, height: 26 } },
      ],
      // Rings around the start, one for each hop.
      layout: {
        name: 'breadthfirst',
        circle: true,
        roots: starts.map((id) => `n${id}`),
        animate: false,
        padding: 40,
        spacingFactor: 1,
      },
      maxZoom: 2.5,
      minZoom: 0.1,
    });
    cy.on('tap', 'edge', (e) => onEdge(e.target.data('edge')));
    cy.on('tap', 'node', (e) => onNode(e.target.data('node')));
    // Pointing at something leaves only what it touches in full color.
    cy.on('mouseover', 'node, edge', (e) => {
      const near = e.target.isNode() ? e.target.closedNeighborhood() : e.target.union(e.target.connectedNodes());
      cy.elements().difference(near).addClass('away');
      near.nodes().addClass('near');
      container.current!.style.cursor = 'pointer';
    });
    cy.on('mouseout', 'node, edge', () => {
      cy.elements().removeClass('away near');
      container.current!.style.cursor = '';
    });
    graph.current = cy;

    // The walk unfolds from where it starts, one hop after the other. The view is already set for
    // where everything ends up, so nothing zooms.
    let settled = true;
    let timer: number | undefined;
    if (!prefersLessMotion() && cy.nodes().length <= MAX_MOVING) {
      const hops = new Map<string, number>();
      for (const { edge, hop } of edges) {
        for (const node of [edge.from_node, edge.to_node]) hops.set(node, Math.min(hop, hops.get(node) ?? Infinity));
      }
      const start = cy.nodes('.start');
      const box = start.boundingBox({ includeLabels: false });
      const center = { x: (box.x1 + box.x2) / 2, y: (box.y1 + box.y2) / 2 };
      const ends = cy.nodes().map((node) => ({ node, position: { ...node.position() } }));
      settled = false;
      cy.edges().style('opacity', 0);
      let longest = 0;
      ends.forEach(({ node, position }, i) => {
        if (node.hasClass('start')) return;
        const wait = ((hops.get(node.data('node')) ?? 1) - 1) * 160 + (i % 8) * 25;
        longest = Math.max(longest, wait);
        node.position(center).style('opacity', 0);
        node.delay(wait).animate({ position, style: { opacity: 1 } }, { duration: 650, easing: EASE });
      });
      cy.edges().delay(longest * 0.6 + 200).animate({ style: { opacity: 1 } }, { duration: 450 });
      timer = window.setTimeout(() => {
        cy.elements().stop(true).removeStyle('opacity');
        for (const { node, position } of ends) node.position(position);
        settled = true;
        cy.fit(undefined, 40);
      }, longest + 900);
    }

    let width = cy.width();
    let height = cy.height();
    const resize = new ResizeObserver(() => {
      cy.resize();
      if (cy.width() === width && cy.height() === height) return;
      width = cy.width();
      height = cy.height();
      if (settled) cy.fit(undefined, 40);
    });
    if (container.current) resize.observe(container.current);
    return () => {
      window.clearTimeout(timer);
      resize.disconnect();
      cy.destroy();
      graph.current = null;
    };
  }, [edges, starts, colorOf, onEdge, onNode]);

  useEffect(() => {
    graph.current?.edges().removeClass('chosen');
    if (selected !== null) graph.current?.getElementById(`e${selected}`).addClass('chosen');
  }, [selected, edges, starts, colorOf]);

  const still = () => (prefersLessMotion() ? 0 : 260);
  function zoom(by: number) {
    const cy = graph.current;
    if (!cy) return;
    const middle = { x: cy.width() / 2, y: cy.height() / 2 };
    cy.stop().animate({ zoom: { level: cy.zoom() * by, renderedPosition: middle } }, { duration: still(), easing: EASE });
  }

  // The list next to the drawing holds the same edges for people who cannot use it.
  return (
    <>
      <div ref={container} aria-hidden className="size-full" />
      <div className="absolute right-3 bottom-3 flex rounded-full bg-panel p-0.5 shadow-card">
        <IconButton label="Zoom out" onClick={() => zoom(1 / 1.4)}>
          <Minus className="size-4" />
        </IconButton>
        <IconButton label="Zoom in" onClick={() => zoom(1.4)}>
          <Plus className="size-4" />
        </IconButton>
        <IconButton
          label="Fit everything"
          onClick={() =>
            graph.current
              ?.stop()
              .animate({ fit: { eles: graph.current.elements(), padding: 40 } }, { duration: still(), easing: EASE })
          }
        >
          <Maximize className="size-3.5" />
        </IconButton>
      </div>
    </>
  );
}
