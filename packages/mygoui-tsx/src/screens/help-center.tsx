import { ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { UIArcMarkdownView } from "../uiarc/markdown-view";
import {
  DialogButton,
  EmptyState,
  FieldError,
  ScreenCard,
  ScreenDialog,
  ScreenField,
  ScreenSelectField,
  ScreenShell,
  SearchInput,
  SegmentedControl,
  Separator,
  SidebarHeading,
  SidebarItem,
  TitleButton,
  formatIntComma,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";

export interface HelpCenterScreenProps extends CompositionBaseProps {}

interface HelpArticle {
  id: string;
  category: string;
  title: string;
  summary: string;
  body: string;
  published: boolean;
  views: number;
  yesVotes: number;
  noVotes: number;
  voted: boolean;
}

const CATEGORIES = ["Getting started", "Billing & seats", "API & webhooks", "Security"];

/** Source help center: Knowledge base studio (screens_commerce_inbox.go). */
export function HelpCenterScreen(props: HelpCenterScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const catNav = signal("All articles");
  const query = signal("");
  const collapsed = signal(false);
  const activeArticleID = signal("kb-1");
  const editMode = signal(0);
  const newOpen = signal(false);
  const newTitle = signal("");
  const newCat = signal("Getting started");
  const newErr = signal("");
  const articles = signal<HelpArticle[]>([
    {
      id: "kb-1", category: "Getting started", title: "Quickstart: connect your first workspace",
      summary: "Provision an API key, verify your domain, and stream your first telemetry event in under 3 minutes.",
      body: "## 1. Create a scoped token\n\nOpen **API keys & webhooks** and mint a `write:events` credential.\n\n## 2. Verify TLS & ingest\n\nSend a `POST /v1/events` payload with your workspace ID header. Live records appear in **Metrics dashboard** within 2 seconds.",
      published: true, views: 4820, yesVotes: 142, noVotes: 4, voted: false,
    },
    {
      id: "kb-2", category: "Billing & seats", title: "How prorated seat upgrades are calculated",
      summary: "Adding seats mid-cycle bills only for remaining days and applies annual discounts automatically.",
      body: "## Proration rules\n\nSeats added mid-month are billed on a per-hour basis until the next invoice anchor date.\n\n- Downgrades take effect at renewal.\n- Service tokens never consume paid seats.",
      published: true, views: 2190, yesVotes: 88, noVotes: 7, voted: false,
    },
    {
      id: "kb-3", category: "API & webhooks", title: "Verifying HMAC-SHA256 webhook signatures",
      summary: "Validate X-Signature-256 against the raw request body with a 5-minute replay tolerance window.",
      body: "## Signature header\n\nEvery webhook includes `X-Timestamp` and `X-Signature-256`.\n\nCompute HMAC-SHA256 over `<timestamp>.<raw_body>` using your signing secret and compare in constant time.",
      published: true, views: 3640, yesVotes: 196, noVotes: 2, voted: false,
    },
    {
      id: "kb-4", category: "Security", title: "Configuring SAML 2.0 & SCIM directory sync",
      summary: "Draft runbook for Okta and Microsoft Entra ID group-to-role attribute mapping.",
      body: "## SAML attributes\n\nMap `groups` to `Admin`, `Editor`, or `Viewer` workspace roles. Enable SCIM provisioning to revoke sessions automatically upon offboarding.",
      published: false, views: 410, yesVotes: 18, noVotes: 1, voted: false,
    },
  ]);
  let nextKBSeq = 5;

  const filteredIDs = (): string[] => {
    const cat = catNav.get();
    const q = query.get().trim().toLowerCase();
    return articles
      .get()
      .filter((a) => {
        if (cat !== "All articles" && a.category !== cat) return false;
        if (q !== "" && !`${a.title} ${a.summary} ${a.body}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .map((a) => a.id);
  };
  const findArticle = (id: string): HelpArticle | undefined => articles.get().find((a) => a.id === id);
  const currentArticle = (): HelpArticle | undefined => {
    const direct = findArticle(activeArticleID.get());
    if (direct) return direct;
    const vis = filteredIDs();
    if (vis.length > 0) return findArticle(vis[0]);
    return undefined;
  };
  const mutateArticle = (id: string, fn: (a: HelpArticle) => void) => {
    articles.set(
      articles.get().map((a) => {
        if (a.id !== id) return a;
        const copy = { ...a };
        fn(copy);
        return copy;
      })
    );
  };

  return (
    <>
      <ScreenShell
        label={props.label}
        style={props.style}
        height={660}
        sidebarWidth={194}
        collapseSignal={collapsed}
        toggleLabel="Toggle inbox sidebar"
        brandIcon="BookOpen"
        brandName="Help Center"
        scrollContent
        scrollLabel="Knowledge base"
        contentPadding={0}
        contentGap={0}
        toasts={toasts}
        titleLeading={
          <SearchInput
            label="Search help articles"
            placeholder="Search articles..."
            value={query}
            height={30}
            style={{ w: 210, minW: 140 }}
          />
        }
        trailing={
          <>
            <SegmentedControl label="Article mode" items={["Read", "Edit"]} value={editMode} />
            <TitleButton
              text="New article"
              variant="primary"
              onClick={() => {
                newTitle.set("");
                newErr.set("");
                newOpen.set(true);
              }}
            />
          </>
        }
        sidebar={
          <>
            <SidebarItem label="All articles" icon="Layers" active={() => catNav.get() === "All articles"} onClick={() => catNav.set("All articles")} />
            <SidebarHeading text="Collections" />
            <SidebarItem label="Getting started" icon="Rocket" active={() => catNav.get() === "Getting started"} onClick={() => catNav.set("Getting started")} />
            <SidebarItem label="Billing & seats" icon="CreditCard" active={() => catNav.get() === "Billing & seats"} onClick={() => catNav.set("Billing & seats")} />
            <SidebarItem label="API & webhooks" icon="Webhook" active={() => catNav.get() === "API & webhooks"} onClick={() => catNav.set("API & webhooks")} />
            <SidebarItem label="Security" icon="ShieldCheck" active={() => catNav.get() === "Security"} onClick={() => catNav.set("Security")} />
          </>
        }
        content={
          <Column style={{ w: "fill", minW: 0, p: 14, px: 16, gap: 12 }}>
            <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, gap: 8 }}>
              <For each={() => filteredIDs()} key={(aid: string) => aid}>
                {(aid: string) => {
                  const art = findArticle(aid);
                  if (!art) return null;
                  const active = () => currentArticle()?.id === aid;
                  return (
                    <ButtonBase
                      role="radio"
                      label={art.title}
                      checked={active}
                      onClick={() => activeArticleID.set(aid)}
                      style={() => ({
                        direction: "vertical",
                        align: "start",
                        grow: 200,
                        minW: 180,
                        p: 10,
                        px: 12,
                        gap: 4,
                        radius: 10,
                        borderWidth: 1,
                        cursor: "pointer",
                        bg: active() ? t().surfaceMuted : t().surface,
                        borderColor: active() ? t().foreground : t().borderSubtle,
                      })}
                    >
                      <Text style={() => ({ fg: t().textMuted, fontSize: 10.5, fontWeight: 500, noWrap: true })}>
                        {art.category}
                      </Text>
                      <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true, w: "fill" })}>
                        {art.title}
                      </Text>
                    </ButtonBase>
                  );
                }}
              </For>
            </Row>

            <Show
              when={() => !!currentArticle()}
              fallback={
                <EmptyState
                  title="No matching articles"
                  description="Try another keyword or clear category filters."
                  action={
                    <UIArcButton
                      text="Reset filters"
                      size="small"
                      onClick={() => {
                        query.set("");
                        catNav.set("All articles");
                      }}
                      style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
                    />
                  }
                />
              }
            >
              <ScreenCard>
                <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8, wrap: true }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 16, fontWeight: 500, grow: 1, minW: 0, noWrap: false })}>
                    {() => currentArticle()?.title || ""}
                  </Text>
                  <UIArcButton
                    text={() => (currentArticle() && currentArticle()!.published ? "Published" : "Draft · Publish")}
                    variant="secondary"
                    size="small"
                    onClick={() => {
                      const art = currentArticle();
                      if (!art) return;
                      mutateArticle(art.id, (a) => {
                        a.published = !a.published;
                      });
                    }}
                    style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
                  />
                </Row>
                <Text style={() => ({ fg: t().textSecondary, fontSize: 14, lineHeight: 1.45, noWrap: false })}>
                  {() => currentArticle()?.summary || ""}
                </Text>
                <Separator />
                <For
                  each={() => {
                    const art = currentArticle();
                    return [art ? `${art.id}:${editMode.get()}` : ""];
                  }}
                  key={(k: string) => k}
                >
                  {(_k: string) => {
                    const art = currentArticle();
                    if (!art) return null;
                    if (editMode.get() === 1) {
                      return <ArticleEditor article={art} onSave={(body) => {
                        mutateArticle(art.id, (a) => {
                          a.body = body;
                        });
                        editMode.set(0);
                        toasts.push({ title: "Saved " + art.title, tone: "success" });
                      }} />;
                    }
                    return <UIArcMarkdownView source={art.body} />;
                  }}
                </For>
                <Separator />
                <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "spaceBetween", wrap: true, gap: 8 }}>
                  <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}>
                    {() => {
                      const a = currentArticle();
                      if (!a) return "";
                      return `${formatIntComma(a.views)} views · ${a.yesVotes} helpful / ${a.noVotes} not helpful`;
                    }}
                  </Text>
                  <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
                    <UIArcButton
                      text="Helpful"
                      variant="secondary"
                      size="small"
                      disabled={() => !!(currentArticle() && currentArticle()!.voted)}
                      onClick={() => {
                        const art = currentArticle();
                        if (!art) return;
                        mutateArticle(art.id, (a) => {
                          a.yesVotes += 1;
                          a.voted = true;
                        });
                      }}
                      style={{ minH: 28, h: 28, px: 9, radius: 8, fontSize: 12 }}
                    />
                    <UIArcButton
                      text="Needs detail"
                      variant="ghost"
                      size="small"
                      disabled={() => !!(currentArticle() && currentArticle()!.voted)}
                      onClick={() => {
                        const art = currentArticle();
                        if (!art) return;
                        mutateArticle(art.id, (a) => {
                          a.noVotes += 1;
                          a.voted = true;
                        });
                      }}
                      style={{ minH: 28, h: 28, px: 9, radius: 8, fontSize: 12 }}
                    />
                  </Row>
                </Row>
              </ScreenCard>
            </Show>
          </Column>
        }
      />

      <ScreenDialog
        open={newOpen}
        title="Create help article"
        label="New help article dialog"
        width={400}
        footer={
          <>
            <DialogButton text="Cancel" variant="ghost" onClick={() => newOpen.set(false)} />
            <DialogButton
              text="Create draft"
              variant="primary"
              onClick={() => {
                const title = newTitle.get().trim();
                if (title === "") {
                  newErr.set("Enter an article title.");
                  return;
                }
                nextKBSeq += 1;
                const id = `kb-${nextKBSeq}`;
                articles.set([
                  {
                    id,
                    category: newCat.get(),
                    title,
                    summary: "New draft article.",
                    body: "## Overview\n\nAdd customer-facing steps here.",
                    published: false,
                    views: 1,
                    yesVotes: 0,
                    noVotes: 0,
                    voted: false,
                  },
                  ...articles.get(),
                ]);
                activeArticleID.set(id);
                editMode.set(1);
                newOpen.set(false);
              }}
            />
          </>
        }
      >
        <Column style={{ w: "fill", minW: 0, gap: 10 }}>
          <ScreenField label="Article title" value={newTitle} placeholder="Rotating webhook secrets" />
          <ScreenSelectField label="Category" options={CATEGORIES} value={newCat} />
          <FieldError error={newErr} />
        </Column>
      </ScreenDialog>
    </>
  );
}

function ArticleEditor(props: { article: HelpArticle; onSave: (body: string) => void }) {
  const bodyDraft = signal(props.article.body);
  return (
    <Column style={{ w: "fill", minW: 0, gap: 8 }}>
      <ScreenField label="Markdown article body" value={bodyDraft} multiline rows={8} />
      <Row style={{ w: "fill", minW: 0, direction: "horizontal" }}>
        <UIArcButton
          text="Save article"
          variant="primary"
          size="small"
          onClick={() => props.onSave(bodyDraft.get())}
          style={{ minH: 30, h: 30, px: 10, radius: 9, fontSize: 12 }}
        />
      </Row>
    </Column>
  );
}
