import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { getEnv } from "../env";

/** Where uploaded photos live. Another place, such as cloud storage, only needs another version of this. */
export interface FileStorage {
  save(name: string, data: Buffer): Promise<void>;
  read(name: string): Promise<Buffer | null>;
  remove(name: string): Promise<void>;
}

/** Names are made by this website. Anything else, such as a path to another folder, is refused. */
export const isFileName = (name: string) => /^[0-9a-f-]{36}\.webp$/.test(name);

export class DiskStorage implements FileStorage {
  constructor(private readonly folder: string) {}

  private path(name: string) {
    if (!isFileName(name)) throw new Error("Not a stored file");
    return join(/* turbopackIgnore: true */ this.folder, name);
  }
  async save(name: string, data: Buffer) {
    await mkdir(this.folder, { recursive: true });
    await writeFile(this.path(name), data, { flag: "wx" });
  }
  async read(name: string) {
    try {
      return await readFile(this.path(name));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }
  async remove(name: string) {
    await rm(this.path(name), { force: true });
  }
}

export const getStorage = (): FileStorage => new DiskStorage(resolve(/* turbopackIgnore: true */ getEnv().UPLOAD_DIR));
