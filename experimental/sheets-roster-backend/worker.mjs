import { WorkerEntrypoint } from "cloudflare:workers";
import worker, { addAtelierDemoStudent, getEvaluations, seedDemoEvaluations } from "./mes-classes-worker.mjs";

export class TeacherRosterWriter extends WorkerEntrypoint {
  async addAtelierDemoStudent() {
    return addAtelierDemoStudent(this.env);
  }

  async readDemoEvaluations() {
    return getEvaluations(this.env.GOOGLE_SHEETS);
  }

  async seedDemoEvaluations() {
    return seedDemoEvaluations(this.env);
  }
}

export default worker;
