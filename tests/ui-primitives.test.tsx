// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type React from "react";
import { describe, expect, it, vi } from "vitest";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import { Input, Label, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import WorkspaceLoading from "@/app/(app)/loading";

describe("workspace loading", () => {
  it("announces loading once and hides reduced-motion-safe placeholders from assistive technology", async () => {
    const shell = (WorkspaceLoading as unknown as () => { type: (props: unknown) => Promise<React.ReactElement>; props: unknown })();
    const { container } = render(await shell.type(shell.props));
    expect(screen.getByRole("status", { name: "Loading workspace" })).toHaveTextContent("Loading workspace");
    expect(container.querySelector('[aria-hidden="true"]')).toHaveClass("motion-safe:animate-pulse");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("<Button>", () => {
  it("renders its label and fires onClick", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not fire when disabled", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    );
    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).toBeDisabled();
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("applies the variant and size styles", () => {
    const { rerender } = render(<Button variant="danger">Delete</Button>);
    // #403: danger is an outline; solid red is kept for confirm dialogs.
    expect(screen.getByRole("button")).toHaveClass("text-danger", "border");
    rerender(
      <Button variant="outline" size="sm">
        Cancel
      </Button>,
    );
    const btn = screen.getByRole("button");
    expect(btn).toHaveClass("border-slate-300");
    expect(btn).toHaveClass("h-9");
  });

  it("keeps caller classes alongside the variant", () => {
    render(<Button className="w-full">Go</Button>);
    expect(screen.getByRole("button")).toHaveClass("w-full");
  });
});

describe("<Alert>", () => {
  it("marks errors as an alert for screen readers", () => {
    render(<Alert variant="error">Something broke</Alert>);
    expect(screen.getByRole("alert")).toHaveTextContent("Something broke");
  });

  it("does not use the alert role for non-error variants", () => {
    render(<Alert variant="info">Just so you know</Alert>);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Just so you know")).toBeInTheDocument();
  });

  it("styles each variant distinctly", () => {
    const { rerender, container } = render(<Alert variant="warning">w</Alert>);
    expect(container.firstChild).toHaveClass("bg-amber-50");
    rerender(<Alert variant="success">s</Alert>);
    expect(container.firstChild).toHaveClass("bg-blue-50");
  });
});

describe("<Card>", () => {
  it("composes header, title and content", () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Spend guardrails</CardTitle>
        </CardHeader>
        <CardContent>Body copy</CardContent>
      </Card>,
    );
    expect(
      screen.getByRole("heading", { name: "Spend guardrails" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Body copy")).toBeInTheDocument();
  });
});

describe("<PageHeader>", () => {
  it("renders the title, description and actions without an eyebrow label (#403)", () => {
    render(
      <PageHeader
        eyebrow="Launch"
        title="Campaigns"
        description="Review before anything spends."
        actions={<Button>New campaign</Button>}
      />,
    );
    expect(screen.queryByText("Launch")).toBeNull();
    expect(screen.getByRole("heading", { name: "Campaigns" })).toBeInTheDocument();
    expect(screen.getByText("Review before anything spends.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New campaign" })).toBeInTheDocument();
  });
});

describe("form primitives", () => {
  it("uses the shared keyboard outline without an extra focus ring", async () => {
    const user = userEvent.setup();
    render(<><Input aria-label="Name" /><Textarea aria-label="Notes" /><Select aria-label="Region"><option>North</option></Select></>);
    for (const label of ["Name", "Notes", "Region"]) {
      const control = screen.getByLabelText(label);
      expect(control).not.toHaveClass("focus:ring-2");
      await user.tab();
      expect(control).toHaveFocus();
    }
  });

  it("associates a label with its input and accepts typing", async () => {
    render(
      <>
        <Label htmlFor="cap">Weekly cap</Label>
        <Input id="cap" placeholder="No cap" />
      </>,
    );
    const input = screen.getByLabelText("Weekly cap");
    await userEvent.type(input, "7000");
    expect(input).toHaveValue("7000");
  });

  it("forwards a ref to the underlying input", () => {
    const ref = { current: null as HTMLInputElement | null };
    render(<Input ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
  });

  it("renders a textarea that accepts multiline text", async () => {
    render(<Textarea aria-label="Notes" />);
    const area = screen.getByLabelText("Notes");
    expect(area).toHaveClass("scrollbar-stable", "overflow-y-scroll", "resize-y", "min-w-0");
    await userEvent.type(area, "line one{enter}line two");
    expect(area).toHaveValue("line one\nline two");
  });

  it("preserves textarea refs, fixed sizing overrides and native constraints", () => {
    const ref = { current: null as HTMLTextAreaElement | null };
    render(<Textarea ref={ref} aria-label="Fixed notes" rows={4} maxLength={100} disabled className="resize-none" />);
    expect(ref.current).toBe(screen.getByLabelText("Fixed notes"));
    expect(ref.current).toHaveClass("resize-none", "scrollbar-stable", "overflow-y-scroll");
    expect(ref.current).not.toHaveClass("resize-y");
    expect(ref.current).toHaveAttribute("rows", "4");
    expect(ref.current).toHaveAttribute("maxlength", "100");
    expect(ref.current).toBeDisabled();
  });

  it("respects the disabled state", () => {
    render(<Input aria-label="Locked" disabled />);
    expect(screen.getByLabelText("Locked")).toBeDisabled();
  });
});

describe("<Spinner>", () => {
  it("animates and merges custom classes", () => {
    const { container } = render(<Spinner className="h-8 w-8" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveClass("animate-spin");
    expect(svg).toHaveClass("h-8");
  });
});

describe("<InfoHint>", () => {
  it("hides its explanation until asked", () => {
    render(<InfoHint>Radius around each city.</InfoHint>);
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(screen.getByRole("button", { name: "More info" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("reveals the explanation on hover", async () => {
    render(<InfoHint>Radius around each city.</InfoHint>);
    await userEvent.hover(screen.getByRole("button", { name: "More info" }));
    expect(screen.getByRole("tooltip")).toHaveTextContent(
      "Radius around each city.",
    );
  });

  it("opens on keyboard focus so it is not mouse-only", async () => {
    render(<InfoHint label="Explain budget">Daily spend.</InfoHint>);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Explain budget" })).toHaveFocus();
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
  });

  it("opens on tap where there is no hover (touch)", () => {
    render(<InfoHint>Details</InfoHint>);
    // A touch tap fires click without a preceding mouseenter.
    fireEvent.click(screen.getByRole("button", { name: "More info" }));
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
  });

  it("closes again when the pointer leaves", async () => {
    render(<InfoHint>Details</InfoHint>);
    const trigger = screen.getByRole("button", { name: "More info" });
    await userEvent.hover(trigger);
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
    await userEvent.unhover(trigger);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

describe("<Button> busy and disabled reason (#3430)", () => {
  it("busy shows a spinner, keeps the label for width, and ignores clicks", async () => {
    const onClick = vi.fn();
    render(<Button busy onClick={onClick}>Save</Button>);
    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).toHaveAttribute("aria-busy", "true");
    expect(btn).toHaveAttribute("aria-disabled", "true");
    expect(btn.querySelector("svg.animate-spin")).not.toBeNull();
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("a disabled button with a reason exposes it and stays focusable", async () => {
    const onClick = vi.fn();
    render(<Button disabled disabledReason="Add a budget first" onClick={onClick}>Launch</Button>);
    const btn = screen.getByRole("button", { name: /Launch/ });
    expect(btn).toHaveAccessibleDescription("Add a budget first");
    expect(btn).toHaveAttribute("title", "Add a budget first");
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("the reason is hidden once the button is enabled", () => {
    render(<Button disabledReason="Add a budget first">Launch</Button>);
    expect(screen.getByRole("button")).not.toHaveAttribute("aria-disabled");
    expect(screen.queryByText("Add a budget first")).toBeNull();
  });
});
