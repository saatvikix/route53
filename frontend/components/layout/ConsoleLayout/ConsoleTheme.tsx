"use client";

import { useEffect } from "react";
import { applyTheme, type Theme } from "@cloudscape-design/components/theming";

const theme: Theme = {
  tokens: {
    borderRadiusButton: "4px",
    borderRadiusContainer: "3px",
    borderRadiusInput: "4px",
    borderRadiusFlashbar: "4px",
    borderWidthFlashbarInlineStart: "3px",
    colorBackgroundFlashbarSuccess: "#edf8ef",
    colorBackgroundFlashbarError: "#fff0ee",
    colorBackgroundFlashbarInfo: "#edf3fc",
    colorBackgroundFlashbarWarning: "#fff8e5",
    colorTextNotificationDefault: "#202633",
    colorTextNotificationYellow: "#382a10",
    colorBackgroundButtonPrimaryDefault: "#25262a",
    colorBackgroundButtonPrimaryHover: "#3e4148",
    colorBackgroundButtonPrimaryActive: "#131416",
    colorTextButtonPrimaryDefault: "#ffffff",
    colorTextButtonPrimaryHover: "#ffffff",
    colorTextButtonPrimaryActive: "#ffffff",
    colorBorderButtonNormalDefault: "#7b8089",
    colorBorderButtonNormalHover: "#333840",
    colorBorderButtonNormalActive: "#25262a",
    colorTextButtonNormalDefault: "#25262a",
    colorTextButtonNormalHover: "#131416",
    colorTextButtonNormalActive: "#131416",
    colorBorderContainerTop: "#d9dce2",
    colorBorderDividerDefault: "#d9dce2",
    colorBackgroundItemSelected: "#eef3fd",
    colorBorderItemSelected: "#6683c2",
    spaceButtonVertical: "4px",
    spaceButtonHorizontal: "14px",
    spaceFieldVertical: "4px",
  },
};

export default function ConsoleTheme() {
  useEffect(() => {
    const applied = applyTheme({ theme });
    return () => applied.reset();
  }, []);
  return null;
}
