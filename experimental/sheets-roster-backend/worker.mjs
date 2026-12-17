import { WorkerEntrypoint } from "cloudflare:workers";
import worker, { addAtelierDemoStudent } from "./mes-classes-worker.mjs";

export class TeacherRosterWriter extends WorkerEntrypoint {
  async addAtelierDemoStudent() {
    return addAtelierDemoStudent(this.env);
  }
}

export default worker;
