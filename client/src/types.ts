export type Role = "admin" | "member";
export type UserPatch = { name?: string; email?: string; role?: Role; active?: boolean };
export type Priority = "low" | "medium" | "high";
export type ColumnStage = "todo" | "in_progress" | "done" | null;

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
}

export interface Card {
  id: string;
  columnId?: string;
  storyNumber: number;
  storyCode: string;
  title: string;
  description: string;
  asA: string;
  want: string;
  soThat: string;
  priority: Priority;
  assigneeId: string | null;
  assignee?: { id: string; name: string } | null;
  dueDate: string | null;
  position?: number;
  archived: boolean;
}

export interface Column {
  id: string;
  name: string;
  position?: number;
  stage: ColumnStage;
  cards: Card[];
}

export interface Board {
  id: string;
  name: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  columns: Column[];
}

export interface Project {
  id: string;
  code: string;
  name: string;
  description: string;
  totalStories: number;
  completedStories: number;
  progress: number;
}
