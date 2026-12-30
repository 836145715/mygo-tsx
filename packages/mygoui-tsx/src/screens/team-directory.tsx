import { Column, For, Grid, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcAvatar } from "../uiarc/avatar";
import { UIArcButton } from "../uiarc/button";
import { UIArcInput } from "../uiarc/input";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  DynamicBadge,
  Inset,
  LabelValue,
  SectionHeader,
  SelectableRow,
  useCompositionView,
} from "../blocks/shared";
import { ScreenFrame } from "./shared";

export interface TeamDirectoryScreenProps extends CompositionBaseProps {}

interface Person {
  id: string;
  name: string;
  role: string;
  department: "Engineering" | "Design" | "Sales";
  location: string;
  email: string;
  status: "Online" | "Away" | "Offline";
}

const PEOPLE: Person[] = [
  { id: "p1", name: "Maya Chen", role: "Staff Engineer", department: "Engineering", location: "San Francisco", email: "maya@acme.test", status: "Online" },
  { id: "p2", name: "Devon Ruiz", role: "Product Designer", department: "Design", location: "Austin", email: "devon@acme.test", status: "Away" },
  { id: "p3", name: "Priya Nair", role: "Frontend Engineer", department: "Engineering", location: "London", email: "priya@acme.test", status: "Online" },
  { id: "p4", name: "Jonas Weber", role: "Solutions Lead", department: "Sales", location: "Berlin", email: "jonas@acme.test", status: "Offline" },
  { id: "p5", name: "Sofia Alvarez", role: "Account Executive", department: "Sales", location: "Madrid", email: "sofia@acme.test", status: "Online" },
  { id: "p6", name: "Kenji Sato", role: "Design Systems Lead", department: "Design", location: "Tokyo", email: "kenji@acme.test", status: "Away" },
];

export function TeamDirectoryScreen(props: TeamDirectoryScreenProps = {}) {
  const { t, compact } = useCompositionView();
  const query = signal("");
  const department = signal("All");
  const selectedId = signal("p1");
  const status = signal("Select a teammate to view their profile");
  const filtered = () => {
    const q = query.get().trim().toLowerCase();
    if (q === "") return PEOPLE;
    return PEOPLE.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q)
    );
  };
  const active = () => PEOPLE.find((p) => p.id === selectedId.get()) || PEOPLE[0];

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="People"
      subtitle="Team directory"
      badge="6 people"
      trailing={
        <UIArcToggleGroup
          label="Department filter"
          items={[
            { value: "All", label: "All" },
            { value: "Engineering", label: "Eng" },
            { value: "Design", label: "Design" },
            { value: "Sales", label: "Sales" },
          ]}
          value={department}
          style={{ w: "fit" }}
        />
      }
    >
      <UIArcInput
        label="Search team directory"
        placeholder="Search people, roles or cities…"
        search
        value={query}
        style={{ w: "fill", minW: 0 }}
      />
      <Grid columns={() => (compact() ? 1 : 2)} style={{ w: "fill", minW: 0, gap: 8 }}>
        <For each={() => filtered()} key={(p: Person) => p.id}>
          {(person: Person) => (
            <SelectableRow
              label={`person-${person.name}`}
              active={() => selectedId.get() === person.id}
              onClick={() => {
                selectedId.set(person.id);
                status.set(`Selected ${person.name}`);
              }}
              padding={9}
            >
              <Row style={{ w: "fill", minW: 0, gap: 8, align: "center" }}>
                <UIArcAvatar name={person.name} size="medium" />
                <Column style={{ minW: 0, gap: 1, grow: 1 }}>
                  <Text style={{ fg: t().foreground, fontSize: 12, fontWeight: 600, noWrap: true }}>
                    {person.name}
                  </Text>
                  <Text style={{ fg: t().textSecondary, fontSize: 11, noWrap: true }}>
                    {person.role}
                  </Text>
                  <Text style={{ fg: t().textMuted, fontSize: 10, noWrap: true }}>
                    {person.location} · {person.department}
                  </Text>
                </Column>
                <Badge
                  tone={person.status === "Online" ? "success" : person.status === "Away" ? "warning" : "neutral"}
                  size="small"
                  dot
                >
                  {person.status}
                </Badge>
              </Row>
            </SelectableRow>
          )}
        </For>
      </Grid>
      <Inset style={() => ({ gap: 8 })}>
        <SectionHeader
          title={() => active().name}
          subtitle={() => active().role + " · " + active().department}
          trailing={<DynamicBadge tone={() => (active().status === "Online" ? "success" : active().status === "Away" ? "warning" : "neutral")} size="small">{() => active().status}</DynamicBadge>}
        />
        <Row style={{ w: "fill", minW: 0, gap: 10, align: "center", wrap: true }}>
          <UIArcAvatar name={active().name} size="large" />
          <Column style={{ minW: 0, gap: 4, grow: 1 }}>
            <LabelValue label="Email" value={() => active().email} />
            <LabelValue label="Location" value={() => active().location} />
            <LabelValue label="Department" value={() => active().department} />
          </Column>
        </Row>
        <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", wrap: true }}>
          <UIArcButton
            label="Message teammate"
            text="Message"
            variant="primary"
            size="small"
            onClick={() => status.set(`Message composer opened for ${active().name}`)}
          />
          <UIArcButton
            label="Copy teammate email"
            text="Copy email"
            variant="ghost"
            size="small"
            onClick={() => status.set(`Copied ${active().email}`)}
          />
          <Text style={{ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 }}>
            {() => status.get()}
          </Text>
        </Row>
      </Inset>
    </ScreenFrame>
  );
}
