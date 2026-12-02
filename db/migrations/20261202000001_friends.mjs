/**
 * Pessoas vinculadas a outra conta do app. Quem convida cria uma linha
 * "invited"; quando a outra pessoa tem conta, ela recebe uma linha "request"
 * e precisa aceitar. Só depois de aceito os lançamentos são espelhados.
 *
 * Lançamento espelhado: `mirror_of` aponta para a cópia na outra conta e
 * `is_mirror` marca a cópia (só quem criou edita; o pago vale para os dois).
 */
export async function up(knex) {
  await knex.schema.createTable("friends", (t) => {
    t.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    t.uuid("user_id").notNullable().references("id").inTable("auth.users").onDelete("CASCADE");
    t.text("name").notNullable();
    t.text("email").notNullable();
    // E-mail de quem convidou (usado ao criar o pedido na outra conta).
    t.text("owner_email").notNullable();
    t.uuid("linked_user_id").references("id").inTable("auth.users").onDelete("SET NULL");
    t.enu("status", ["invited", "request", "accepted"]).notNullable().defaultTo("invited");
    t.timestamp("created_at", { useTz: true }).defaultTo(knex.fn.now());
    t.unique(["user_id", "email"]);
    t.index(["user_id"]);
  });
  await knex.raw(`alter table friends enable row level security`);
  await knex.schema.alterTable("profiles", (t) => t.text("email"));
  await knex.schema.alterTable("transactions", (t) => {
    t.uuid("mirror_of");
    t.boolean("is_mirror").notNullable().defaultTo(false);
  });
}

export async function down(knex) {
  await knex.schema.alterTable("transactions", (t) => {
    t.dropColumn("mirror_of");
    t.dropColumn("is_mirror");
  });
  await knex.schema.alterTable("profiles", (t) => t.dropColumn("email"));
  await knex.schema.dropTableIfExists("friends");
}
