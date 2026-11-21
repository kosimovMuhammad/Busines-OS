import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import enMessages from "@/messages/en.json";
import { LostReasonDialog } from "@/components/deals/lost-reason-dialog";
import { PipelineSwitcher } from "@/components/deals/pipeline-switcher";
import type { Pipeline } from "@/types/api";

const wrap = (ui: React.ReactElement) =>
  render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      {ui}
    </NextIntlClientProvider>
  );

const pipeline = (id: string, name: string): Pipeline => ({
  id,
  name,
  isDefault: id === "p1",
  order: 0,
  stages: [],
});

describe("LostReasonDialog", () => {
  const setup = (onConfirm = vi.fn(), onCancel = vi.fn()) => {
    wrap(
      <LostReasonDialog open dealTitle="Big deal" stageName="Lost" onConfirm={onConfirm} onCancel={onCancel} />
    );
    return { onConfirm, onCancel };
  };

  it("names the deal and the stage", () => {
    setup();
    expect(screen.getByText(/"Big deal" is moving to "Lost"/)).toBeInTheDocument();
  });

  it("keeps confirm disabled until a reason is typed", async () => {
    const { onConfirm } = setup();
    const confirm = screen.getByRole("button", { name: "Mark as lost" });
    expect(confirm).toBeDisabled();

    await userEvent.type(screen.getByRole("textbox"), "   ");
    expect(confirm).toBeDisabled();

    await userEvent.type(screen.getByRole("textbox"), "Too expensive ");
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith("Too expensive");
  });

  it("cancels without confirming", async () => {
    const { onConfirm, onCancel } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe("PipelineSwitcher", () => {
  it("shows a single pipeline as a plain label, with nothing to switch", () => {
    wrap(<PipelineSwitcher pipelines={[pipeline("p1", "Sales")]} value="p1" onChange={vi.fn()} />);
    expect(screen.getByText("Sales")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("shows the current pipeline when there are several", () => {
    wrap(
      <PipelineSwitcher
        pipelines={[pipeline("p1", "Sales"), pipeline("p2", "Retail")]}
        value="p2"
        onChange={vi.fn()}
      />
    );
    expect(screen.getByRole("combobox", { name: "Pipeline" })).toHaveTextContent("Retail");
  });
});
