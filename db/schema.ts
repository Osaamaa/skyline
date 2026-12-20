import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const rooms = sqliteTable("rooms", {
  code: text("code").primaryKey(), host: text("host").notNull(),
  seen: integer("seen").notNull(), snapshot: text("snapshot")
});
export const guests = sqliteTable("guests", {
  id: text("id").notNull(), token: text("token").primaryKey(), code: text("code").notNull().references(()=>rooms.code,{onDelete:"cascade"}),
  seen: integer("seen").notNull(), offer: text("offer"), answer: text("answer"), input: text("input")
});

