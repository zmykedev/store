CREATE TABLE tasks (
  owner TEXT NOT NULL, id TEXT NOT NULL,
  label TEXT NOT NULL, phase TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('todo','doing','done')),
  PRIMARY KEY(owner,id)
);
