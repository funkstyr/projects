import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./alert-dialog";

afterEach(cleanup);

function renderLeaveGame(onOpenChange = vi.fn<(open: boolean) => void>()) {
  render(
    <AlertDialog onOpenChange={onOpenChange}>
      <AlertDialogTrigger variant="destructive">Leave game</AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave this game?</AlertDialogTitle>

          <AlertDialogDescription>A bot takes your Seat.</AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogClose>Stay</AlertDialogClose>

          <AlertDialogClose variant="destructive" value="confirm">
            Leave
          </AlertDialogClose>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>,
  );

  return onOpenChange;
}

test("the trigger opens an alertdialog named by its title and described by its description", () => {
  renderLeaveGame();

  expect(screen.queryByRole("alertdialog")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Leave game" }));

  const dialog = screen.getByRole("alertdialog", { name: "Leave this game?" });

  expect(dialog.getAttribute("aria-describedby")).toBe(
    screen.getByText("A bot takes your Seat.").id,
  );
});

test("each answer closes the dialog", () => {
  const onOpenChange = renderLeaveGame();

  fireEvent.click(screen.getByRole("button", { name: "Leave game" }));
  fireEvent.click(screen.getByRole("button", { name: "Stay" }));

  expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything());
  expect(screen.queryByRole("alertdialog")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Leave game" }));
  fireEvent.click(screen.getByRole("button", { name: "Leave" }));

  expect(screen.queryByRole("alertdialog")).toBeNull();
});
