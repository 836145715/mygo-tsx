import { Column, Text, signal } from "@mygo-tsx/core";
import type { ActionPhase } from "mygoui-tsx";
import {
  ThemeProvider,
  UIArcActionButton,
  UIArcAutocomplete,
  UIArcButton,
  UIArcButtonGroup,
  UIArcCheckbox,
  UIArcCombobox,
  UIArcListbox,
  UIArcMultiSelect,
  UIArcSelect,
  UIArcTagInput,
  UIArcCheckboxGroup,
  UIArcChipGroup,
  UIArcConfirmMorph,
  UIArcCopyButton,
  NewField,
  NewForm,
  UIArcDecimalInput,
  UIArcField,
  UIArcFieldset,
  UIArcFileDropzone,
  UIArcFileUpload,
  UIArcForm,
  UIArcInlineEdit,
  UIArcInput,
  UIArcLink,
  UIArcNumberInput,
  UIArcOTPField,
  UIArcPasswordField,
  UIArcRadioCards,
  UIArcRadioGroup,
  UIArcRating,
  UIArcScrubInput,
  UIArcSearchInput,
  UIArcSegmentedControl,
  UIArcShortcutRecorder,
  UIArcSlider,
  UIArcSwitch,
  UIArcTabs,
  UIArcTextArea,
  UIArcToggle,
  UIArcToggleGroup,
  createAppearance,
  themedTokens,
} from "mygoui-tsx";

// Deterministic acceptance stage used by the headless state+motion harness
// (internal/visualaccept). Mirrors the mygoui v0.6.0 reference stage geometry:
// 420x160 root for compact controls, taller roots for stacked families,
// padding 24, gap 12, start aligned, Neutral accent.
const HEIGHTS: Record<string, number> = {
  "text-input": 200,
  "search-input": 200,
  "password-input": 200,
  "text-area": 200,
  "number-input": 200,
  "decimal-input": 200,
  "checkbox-group": 240,
  "radio-cards": 300,
  tabs: 200,
  "form-and-field": 240,
  "bound-form": 240,
  "file-dropzone": 220,
  "file-upload": 460,
  "inline-edit": 200,
  "otp-input": 200,
  select: 320,
  "multi-select": 360,
  listbox: 260,
  combobox: 340,
  autocomplete: 340,
  "tag-input": 360,
};

const FORMAT_ORDER = ["Bold", "Italic", "Underline", "Code"];
const REGIONS = [
  "us-east-1 (N. Virginia)",
  "us-west-2 (Oregon)",
  "eu-west-1 (Ireland)",
  "ap-northeast-1 (Tokyo)",
  "ap-southeast-1 (Singapore)",
];
const PEOPLE = ["Nathan", "Daniel", "Olivia", "Marcus", "Chloe", "Ava"];
const EXPORT_FORMATS = ["PNG", "JPEG", "WebP", "SVG"];
const ACTION_SUGGESTIONS = [
  "deploy-prod",
  "deploy-staging",
  "rollback-release",
  "scale-workers",
  "tail-logs",
];
const TAG_SUGGESTIONS = ["Design", "Platform", "Security", "Performance", "Mobile", "Web"];
const CHIP_ORDER = ["Keyboard nav", "Virtual scroll", "Oklab tokens", "Native flyout"];
const UPLOAD_ITEMS = [
  { name: "design-tokens.json", size: "24 KB", status: "done", progress: 100 },
  { name: "bundle-darwin-arm64.tar.gz", size: "8.0 MB", status: "uploading", progress: 62 },
  { name: "oversized-video.mov", size: "90 MB", status: "error", error: "Exceeds 50 MB limit.", progress: 0 },
];

export default function AcceptStage(props: any = {}) {
  const component = String(props.component || "switch");
  const dark = Boolean(props.dark);
  const disabled = Boolean(props.disabled);
  const invalid = Boolean(props.invalid);
  const initialOff = props.initial === "off";
  const height = HEIGHTS[component] || 160;
  const pick = props.selected === undefined ? "" : String(props.selected);
  const initialValue =
    props.value === undefined
      ? component === "number-input"
        ? 20
        : component === "rating"
        ? pick === "selected-2"
          ? 2
          : 4
        : component === "scrub-input"
        ? 75
        : 50
      : Number(props.value);
  const initialText =
    props.text !== undefined
      ? String(props.text)
      : component === "decimal-input"
      ? "49.50"
      : component === "otp-input"
      ? pick === "empty"
        ? ""
        : pick === "invalid"
        ? "12"
        : pick === "filled" || pick === "disabled"
        ? "482910"
        : "482"
      : component === "inline-edit"
      ? pick === "error" || pick === "empty"
        ? ""
        : "Edge Gateway v2"
      : component === "form-and-field"
      ? pick === "invalid"
        ? "ab"
        : pick === "error"
        ? "demo"
        : pick === "filled"
        ? "acme-studio"
        : ""
      : component === "bound-form"
      ? pick === "invalid"
        ? "bad"
        : pick === "success-submit" || pick === "filled"
        ? "alex@example.com"
        : ""
      : "";
  const initialSelected = props.selected === "beta" ? "beta" : "alpha";

  const choiceDefault =
    component === "radio-cards"
      ? "performance"
      : component === "segmented-control"
      ? "metrics"
      : component === "tabs"
      ? "general"
      : "";
  const choice = signal(pick || choiceDefault);

  const keysDefault =
    component === "checkbox-group"
      ? ["photos"]
      : component === "toggle-group"
      ? ["Bold", "Italic"]
      : component === "chip-group"
      ? ["Keyboard nav", "Oklab tokens"]
      : [];
  let keysInit = keysDefault;
  if (component === "checkbox-group") {
    if (pick === "all") keysInit = ["photos", "videos", "documents"];
    else if (pick === "none") keysInit = [];
    else if (pick === "videos") keysInit = ["videos"];
  } else if (component === "toggle-group") {
    if (pick === "all") keysInit = ["Bold", "Italic", "Underline"];
    else if (pick === "none") keysInit = [];
    else if (pick === "bold") keysInit = ["Bold"];
  } else if (component === "chip-group") {
    if (pick === "all") keysInit = CHIP_ORDER.slice();
    else if (pick === "none") keysInit = [];
  }
  const keys = signal<string[]>(keysInit);
  const actionPhase = signal<ActionPhase>(String(props.phase || "idle") as ActionPhase);
  const copyStatus = signal<string>("idle");
  const range = signal<string>("none");
  const picked = signal<string>("No files selected yet");
  const shortcut = signal<string>(pick === "empty" ? "" : "Ctrl+Shift+P");
  const shortcutNote = signal<string>("");
  const formStatus = signal<string>("");
  const otpErrorProp: any =
    pick === "invalid" ? { error: "Verification code expired." } : {};

  let uploadInit: any[] =
    pick === "empty"
      ? []
      : pick === "uploading"
      ? [UPLOAD_ITEMS[1]]
      : pick === "success"
      ? [UPLOAD_ITEMS[0]]
      : pick === "error"
      ? [UPLOAD_ITEMS[2]]
      : UPLOAD_ITEMS.map((item) => ({ ...item }));
  const uploadFiles = signal<any[]>(uploadInit);

  const app = createAppearance({ dark, accent: "Neutral" });
  const t = () => themedTokens(app);
  const on = signal(!initialOff);
  const value = signal(initialValue);
  const text = signal(initialText);
  const selected = signal(initialSelected);
  const region = signal(
    pick === "empty" || pick === "error"
      ? ""
      : pick === "selected"
      ? REGIONS[1]
      : REGIONS[0]
  );
  const reviewers = signal<string[]>(
    pick === "empty" || pick === "error"
      ? []
      : pick === "many"
      ? [PEOPLE[0], PEOPLE[1], PEOPLE[2]]
      : [PEOPLE[0], PEOPLE[2]]
  );
  const exportFormat = signal(pick === "selected" ? "WebP" : "PNG");
  const ownerName =
    pick === "empty" || pick === "error" ? "" : pick === "selected" ? PEOPLE[2] : PEOPLE[1];
  const owner = signal(ownerName);
  const ownerQuery = signal(ownerName);
  const actionValue = signal(
    pick === "empty" || pick === "error"
      ? ""
      : pick === "selected"
      ? "rollback-release"
      : "deploy"
  );
  const labels = signal<string[]>(
    pick === "empty" || pick === "error"
      ? []
      : pick === "many"
      ? ["Design", "Platform", "Security", "Performance"]
      : ["Design", "Platform"]
  );
  const regionField = NewField(region, (v: string) =>
    v.trim() === "" ? "Select a region." : ""
  );
  const reviewersField = NewField(reviewers, (v: string[]) =>
    v.length === 0 ? "Choose at least one reviewer." : ""
  );
  const ownerField = NewField(owner, (v: string) => (v.trim() === "" ? "Owner is required." : ""));
  const actionField = NewField(actionValue, (v: string) =>
    v.trim() === "" ? "Enter an action." : ""
  );
  const labelsField = NewField(labels, (v: string[]) =>
    v.length === 0 ? "Add at least one label." : ""
  );
  if (pick === "error") {
    regionField.touch();
    reviewersField.touch();
    ownerField.touch();
    actionField.touch();
    labelsField.touch();
  }

  const validateSlug = (v: string): string => {
    const s = v.trim();
    if (s === "") return "";
    if (s.length < 3) return "Enter at least 3 characters";
    if (s === "demo") return "demo is already taken";
    return "";
  };
  const validateEmail = (v: string): string => {
    const s = v.trim();
    if (s === "") return "Enter an email address.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)) return "Check the email format.";
    return "";
  };
  const slugField: any =
    component === "form-and-field" ? NewField(text, validateSlug) : null;
  if (slugField && (pick === "invalid" || pick === "error")) slugField.touch();
  const emailField: any =
    component === "bound-form" ? NewField(text, validateEmail) : null;
  if (emailField && pick === "invalid") emailField.touch();
  const emailForm: any = emailField ? NewForm(emailField) : null;
  const submitEmail = () => {
    if (!emailForm) return;
    formStatus.set(
      emailForm.validate() ? "valid email format" : "enter a valid email address"
    );
  };
  // Some UIArc input props omit `invalid` from their declared props type even
  // though the headless wrappers forward generic ARIA props at runtime.
  const invalidProp: any = invalid ? { invalid: true } : {};
  const radioItems = [
    { value: "alpha", label: "Alpha" },
    { value: "beta", label: "Beta" },
  ];
  const disabledItem = (base: any) => ({ ...base, disabled });

  const orderValues = (list: string[], order: string[]): string =>
    order.filter((v) => list.includes(v)).join(",");

  return (
    <ThemeProvider appearance={app}>
      <Column
        label="accept-root"
        style={() => ({
          w: 420,
          h: height,
          minW: 0,
          minH: 0,
          p: 24,
          gap: 12,
          align: "start",
          bg: t().background,
        })}
      >
        {component === "switch" ? (
          <>
            <UIArcSwitch label="Accept switch" checked={on} disabled={disabled} />
            <Text>{() => "switch: " + (on.get() ? "on" : "off")}</Text>
          </>
        ) : component === "slider" ? (
          <>
            <UIArcSlider
              label="Accept slider"
              value={value}
              min={0}
              max={100}
              step={1}
              disabled={disabled}
              style={{ w: 260, h: 28 }}
            />
            <Text>{() => "value: " + Math.round(value.get())}</Text>
          </>
        ) : component === "button" ? (
          <UIArcButton
            label="Accept button"
            text="Accept button"
            variant="primary"
            disabled={disabled}
          />
        ) : component === "checkbox" ? (
          <>
            <UIArcCheckbox label="Accept checkbox" checked={on} disabled={disabled} />
            <Text>{() => "checkbox: " + (on.get() ? "on" : "off")}</Text>
          </>
        ) : component === "toggle" ? (
          <>
            <UIArcToggle label="Accept toggle" checked={on} disabled={disabled} />
            <Text>{() => "toggle: " + (on.get() ? "on" : "off")}</Text>
          </>
        ) : component === "radiogroup" ? (
          <>
            <UIArcRadioGroup
              label="Accept radio group"
              items={radioItems}
              value={selected}
              disabled={disabled}
            />
            <Text>{() => "radio: " + selected.get()}</Text>
          </>
        ) : component === "copy-button" ? (
          <>
            <UIArcCopyButton
              label="Copy install command"
              text="go get github.com/Cyenoch/mygoui"
              disabled={disabled}
              onSuccess={() => copyStatus.set("copied")}
              onError={() => copyStatus.set("failed")}
            />
            <Text>{() => "copy: " + copyStatus.get()}</Text>
          </>
        ) : component === "checkbox-group" ? (
          <>
            <UIArcCheckboxGroup
              label="Offline access"
              parentLabel="All folders"
              items={[
                disabledItem({ value: "photos", label: "Photos" }),
                disabledItem({ value: "videos", label: "Videos" }),
                disabledItem({ value: "documents", label: "Documents" }),
              ]}
              value={keys}
            />
            <Text>{() => "selected: " + keys.get().length}</Text>
          </>
        ) : component === "radio-cards" ? (
          <>
            <UIArcRadioCards
              label="Compute tier"
              value={choice}
              items={[
                disabledItem({
                  value: "standard",
                  label: "Standard",
                  description: "2 vCPU, 4 GB memory, shared burst",
                  meta: "$18/mo",
                }),
                disabledItem({
                  value: "performance",
                  label: "Performance",
                  description: "4 vCPU, 16 GB memory, dedicated NVMe",
                  meta: "$64/mo",
                }),
                disabledItem({
                  value: "cluster",
                  label: "Cluster",
                  description: "16 vCPU, 64 GB memory, multi-AZ HA",
                  meta: "$220/mo",
                }),
              ]}
            />
            <Text>{() => "plan: " + choice.get()}</Text>
          </>
        ) : component === "segmented-control" ? (
          <>
            <UIArcSegmentedControl
              label="View mode"
              value={choice}
              items={[
                disabledItem({ value: "overview", label: "Overview" }),
                disabledItem({ value: "metrics", label: "Metrics" }),
                disabledItem({ value: "logs", label: "Logs" }),
              ]}
            />
            <Text>{() => "mode: " + choice.get()}</Text>
          </>
        ) : component === "toggle-group" ? (
          <>
            <UIArcToggleGroup
              label="Text formatting"
              mode="multiple"
              value={keys}
              items={FORMAT_ORDER.slice(0, 3).map((v) => disabledItem({ value: v, label: v }))}
            />
            <Text>{() => "format: " + orderValues(keys.get(), FORMAT_ORDER)}</Text>
          </>
        ) : component === "chip-group" ? (
          <>
            <UIArcChipGroup
              label="Capabilities"
              mode="multiple"
              value={keys}
              items={CHIP_ORDER.map((v) => disabledItem({ value: v, label: v }))}
            />
            <Text>{() => "selected: " + keys.get().length}</Text>
          </>
        ) : component === "tabs" ? (
          <>
            <UIArcTabs
              label="Settings tabs"
              value={choice}
              disabled={disabled}
              style={{ gap: 0 }}
              tabs={[
                { value: "general", label: "General", content: "" },
                { value: "security", label: "Security", content: "" },
                { value: "billing", label: "Billing", content: "" },
              ]}
            />
            <Text>{() => "tab: " + choice.get()}</Text>
          </>
        ) : component === "link" ? (
          <UIArcLink
            text="Read architecture guide"
            href="https://github.com/Cyenoch/mygoui"
            external
            tone={pick === "sky" ? "sky" : "neutral"}
          />
        ) : component === "button-group" ? (
          <>
            <UIArcButtonGroup
              label="Range selector"
              variant={pick === "solid" ? "solid" : "outline"}
              disabled={disabled}
              items={[
                { label: "Day", onClick: () => range.set("day") },
                { label: "Week", onClick: () => range.set("week") },
                { label: "Month", onClick: () => range.set("month") },
              ]}
            />
            <Text>{() => "range: " + range.get()}</Text>
          </>
        ) : component === "action-button" ? (
          <>
            <UIArcActionButton
              label="Publish release"
              text="Publish release"
              variant="primary"
              disabled={disabled}
              loadingLabel="Publishing..."
              successLabel="Published"
              errorLabel="Retry failed"
              phase={actionPhase}
            />
            <Text>{() => "phase: " + actionPhase.get()}</Text>
          </>
        ) : component === "confirm-morph" ? (
          <UIArcConfirmMorph
            label="Delete workspace"
            icon="Trash2"
            prompt="Delete?"
            confirmLabel="Delete"
            doneLabel="Deleted"
            destructive
            disabled={disabled}
            defaultArmed={pick === "confirming"}
            onConfirm={
              props.failConfirm
                ? () => Promise.reject(new Error("boom"))
                : undefined
            }
          />
        ) : component === "scrub-input" ? (
          <>
            <UIArcScrubInput
              label="Opacity"
              gripLabel="Adjust Opacity"
              value={value}
              min={0}
              max={100}
              step={1}
              unit="%"
              disabled={disabled}
            />
            <Text>{() => "value: " + Math.round(value.get())}</Text>
          </>
        ) : component === "rating" ? (
          <>
            <UIArcRating
              label="Product rating"
              value={value}
              max={5}
              allowClear
              disabled={disabled}
            />
            <Text>{() => "rating: " + value.get() + " / 5"}</Text>
          </>
        ) : component === "form-and-field" ? (
          <UIArcFieldset legend="Workspace identity" style={{ w: "fill" }}>
            <UIArcField
              label="Slug"
              placeholder="acme-studio"
              description="Choose a short workspace slug."
              value={text}
              state={slugField}
              disabled={disabled}
            />
          </UIArcFieldset>
        ) : component === "bound-form" ? (
          <>
            <UIArcForm
              label="Email check"
              submitLabel="Check email"
              disabled={disabled}
              onSubmit={submitEmail}
            >
              <UIArcField
                label="Email"
                placeholder="alex@example.com"
                value={text}
                state={emailField}
                disabled={disabled}
              />
            </UIArcForm>
            <Text>
              {() => "form: " + text.get() + " / " + (formStatus.get() || "idle")}
            </Text>
          </>
        ) : component === "file-dropzone" ? (
          <>
            <UIArcFileDropzone
              label="Drop files or click to browse"
              hint="Supports PNG, SVG, Go, and JSON files"
              showList={false}
              disabled={disabled}
              onAdd={(paths: string[]) =>
                picked.set(paths.length + " file(s): " + paths.join(", "))
              }
            />
            <Text>{() => picked.get()}</Text>
          </>
        ) : component === "file-upload" ? (
          <UIArcFileUpload
            label="Release assets"
            hint="Drop archives, manifests, or screenshots"
            files={uploadFiles}
            disabled={disabled}
          />
        ) : component === "inline-edit" ? (
          <>
            <UIArcInlineEdit
              label="Service title"
              value={text}
              placeholder="Untitled service"
              variant="title"
              showActions
              defaultEditing={pick === "editing" || pick === "error"}
              validate={(v: string) =>
                v.trim() === "" ? "Service title cannot be empty." : ""
              }
              disabled={disabled}
            />
            <Text>{() => "value: " + (text.get() || "(empty)")}</Text>
          </>
        ) : component === "otp-input" ? (
          <>
            <UIArcOTPField
              label="Two-factor code"
              length={6}
              value={text}
              disabled={disabled}
              {...otpErrorProp}
            />
            <Text>{() => "code: " + (text.get() || "(empty)")}</Text>
          </>
        ) : component === "shortcut-recorder" ? (
          <>
            <UIArcShortcutRecorder
              label="Quick action shortcut"
              value={shortcut}
              style={{ w: "fill" }}
              disabled={disabled}
              onRecordingChange={(on: boolean) =>
                shortcutNote.set(
                  on ? "Listening for shortcut (Esc to cancel)..." : ""
                )
              }
            />
            <Text>
              {() => {
                const note = shortcutNote.get();
                if (note !== "") return note;
                const k = shortcut.get();
                if (k !== "") return "Accelerator: " + k;
                return "No shortcut bound";
              }}
            </Text>
          </>
        ) : component === "text-input" ? (
          <>
            <UIArcInput
              label="Accept text input"
              placeholder="Type here"
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "value: " + text.get()}</Text>
          </>
        ) : component === "search-input" ? (
          <>
            <UIArcSearchInput
              label="Accept search input"
              placeholder="Search..."
              clearLabel="Clear"
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "search: " + text.get()}</Text>
          </>
        ) : component === "password-input" ? (
          <>
            <UIArcPasswordField
              label="Accept password input"
              placeholder="Password"
              toggleLabel="Show password"
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "password: " + text.get().length}</Text>
          </>
        ) : component === "text-area" ? (
          <>
            <UIArcTextArea
              label="Accept text area"
              placeholder="Write here..."
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "text: " + text.get()}</Text>
          </>
        ) : component === "number-input" ? (
          <>
            <UIArcNumberInput
              label="Accept number input"
              value={value}
              min={0}
              max={100}
              step={5}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "number: " + Math.round(value.get())}</Text>
          </>
        ) : component === "select" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Region" state={regionField}>
                <UIArcSelect
                  label="Region"
                  placeholder="Select region"
                  options={REGIONS}
                  value={region}
                  disabled={disabled}
                  triggerStyle={{ w: 240 }}
                />
              </UIArcField>
            ) : (
              <UIArcSelect
                label="Region"
                placeholder="Select region"
                options={REGIONS}
                value={region}
                disabled={disabled}
                triggerStyle={{ w: 240 }}
              />
            )}
            <Text>{() => "Active: " + region.get()}</Text>
          </>
        ) : component === "multi-select" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Reviewers" state={reviewersField}>
                <UIArcMultiSelect
                  label="Reviewers"
                  placeholder="Choose reviewers..."
                  options={PEOPLE}
                  value={reviewers}
                  disabled={disabled}
                  triggerStyle={{ w: 320 }}
                />
              </UIArcField>
            ) : (
              <UIArcMultiSelect
                label="Reviewers"
                placeholder="Choose reviewers..."
                options={PEOPLE}
                value={reviewers}
                disabled={disabled}
                triggerStyle={{ w: 320 }}
              />
            )}
            <Text>
              {() =>
                reviewers.get().length === 0
                  ? "No reviewers assigned"
                  : "Assigned: " + reviewers.get().join(", ")
              }
            </Text>
          </>
        ) : component === "listbox" ? (
          <UIArcListbox
            label="Export format"
            options={pick === "empty" ? [] : EXPORT_FORMATS}
            value={exportFormat}
            disabled={disabled}
            style={{ w: "fill", maxW: 300 }}
          />
        ) : component === "combobox" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Owner" state={ownerField}>
                <UIArcCombobox
                  label="Owner"
                  placeholder="Filter team member..."
                  options={PEOPLE}
                  value={owner}
                  query={ownerQuery}
                  disabled={disabled}
                  style={{ w: 260 }}
                />
              </UIArcField>
            ) : (
              <UIArcCombobox
                label="Owner"
                placeholder="Filter team member..."
                options={PEOPLE}
                value={owner}
                query={ownerQuery}
                disabled={disabled}
                style={{ w: 260 }}
              />
            )}
            <Text>{() => "owner: " + owner.get()}</Text>
          </>
        ) : component === "autocomplete" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Action" state={actionField}>
                <UIArcAutocomplete
                  label="Action"
                  placeholder="Type or pick an action..."
                  suggestions={ACTION_SUGGESTIONS}
                  value={actionValue}
                  disabled={disabled}
                  style={{ w: 280 }}
                />
              </UIArcField>
            ) : (
              <UIArcAutocomplete
                label="Action"
                placeholder="Type or pick an action..."
                suggestions={ACTION_SUGGESTIONS}
                value={actionValue}
                disabled={disabled}
                style={{ w: 280 }}
              />
            )}
            <Text>{() => "action: " + actionValue.get()}</Text>
          </>
        ) : component === "tag-input" ? (
          <>
            {pick === "error" ? (
              <UIArcField label="Labels" state={labelsField}>
                <UIArcTagInput
                  label="Labels"
                  placeholder="Add tag and press Enter"
                  value={labels}
                  suggestions={TAG_SUGGESTIONS}
                  disabled={disabled}
                  style={{ w: 320 }}
                />
              </UIArcField>
            ) : (
              <UIArcTagInput
                label="Labels"
                placeholder="Add tag and press Enter"
                value={labels}
                suggestions={TAG_SUGGESTIONS}
                disabled={disabled}
                style={{ w: 320 }}
              />
            )}
            <Text>{() => "tags: " + labels.get().join(", ")}</Text>
          </>
        ) : component === "decimal-input" ? (
          <>
            <UIArcDecimalInput
              label="Accept decimal input"
              value={text}
              min="0.00"
              max="100.00"
              step="1.00"
              prefix="$"
              disabled={disabled}
              invalid={invalid}
              style={{ w: 260 }}
            />
            <Text>{() => "amount: " + text.get()}</Text>
          </>
        ) : null}
      </Column>
    </ThemeProvider>
  );
}
