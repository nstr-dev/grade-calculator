import { GradebookButton } from "@/components/gradebook-button";
import { GradebookComboBox } from "@/components/gradebook-combobox";

export function GradebookGroup() {
  return (
    <div className="flex flex-row gap-4">
      <GradebookComboBox className="flex-grow w-full" />
      <div className="flex flex-row gap-2">
        <GradebookButton action="create" />
        <GradebookButton action="edit" />
      </div>
    </div>
  );
}
