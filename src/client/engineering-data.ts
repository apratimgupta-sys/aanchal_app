import { api } from "./api";
import type { EngineeringWork } from "../domain/engineering";

export const getEngineeringWorks = () => api<EngineeringWork[]>("/engineering/projects");
