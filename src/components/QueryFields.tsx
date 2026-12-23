import type { QueryForm } from '../lib/query';
import { Field, Input, Segmented, TextArea } from './ui';

export function QueryFields(props: { form: QueryForm; onChange: (form: QueryForm) => void; hops?: boolean }) {
  const { form } = props;
  const set = (changes: Partial<QueryForm>) => props.onChange({ ...form, ...changes });
  return (
    <div className="space-y-4">
      <div>
        <Segmented
          label="What to search with"
          value={form.by}
          options={[
            { value: 'edge', label: 'Like an edge' },
            { value: 'vector', label: 'A vector' },
          ]}
          onChange={(by) => set({ by })}
        />
      </div>
      {form.by === 'edge' ? (
        <Field label="Edge ID" hint="Searches with the vector of this edge.">
          <Input
            inputMode="numeric"
            value={form.edge}
            onChange={(e) => set({ edge: e.target.value })}
            placeholder="For example 12"
          />
        </Field>
      ) : (
        <Field label="Query vector" hint="Numbers with commas or spaces between them, from the model that made the stored vectors.">
          <TextArea
            rows={5}
            value={form.vector}
            onChange={(e) => set({ vector: e.target.value })}
            placeholder="[0.12, -0.03, …]"
          />
        </Field>
      )}
      <div className="grid grid-cols-[1fr_5.5rem] gap-3">
        <Field label="Tags" hint="All must match.">
          <Input value={form.tags} onChange={(e) => set({ tags: e.target.value })} placeholder="tenant:acme" />
        </Field>
        <Field label="Results">
          <Input type="number" min={1} max={200} value={form.k} onChange={(e) => set({ k: e.target.value })} />
        </Field>
      </div>
      {props.hops && (
        <div>
          <span className="mb-1.5 block text-sm font-medium">Follow the graph</span>
          <Segmented
            label="Hops to follow from the results"
            value={form.hops}
            options={[
              { value: 0, label: 'Off' },
              { value: 1, label: '1 hop' },
              { value: 2, label: '2 hops' },
              { value: 3, label: '3 hops' },
            ]}
            onChange={(hops) => set({ hops })}
          />
        </div>
      )}
    </div>
  );
}
