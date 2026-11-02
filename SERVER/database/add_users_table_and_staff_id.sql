CREATE TABLE IF NOT EXISTS public.users (
    id BIGSERIAL PRIMARY KEY,
    staff_id VARCHAR(20) NOT NULL UNIQUE,
    username VARCHAR(100),
    full_name VARCHAR(200),
    email VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = 'users'
    ) THEN
        IF NOT EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'users'
              AND column_name = 'staff_id'
        ) THEN
            ALTER TABLE public.users ADD COLUMN staff_id VARCHAR(20);
        END IF;

        UPDATE public.users
        SET staff_id = LEFT(CONCAT('LEGACY-', id::text), 20)
        WHERE staff_id IS NULL;

        ALTER TABLE public.users ALTER COLUMN staff_id SET NOT NULL;
    END IF;
END
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'users_staff_id_unique'
    ) THEN
        ALTER TABLE public.users ADD CONSTRAINT users_staff_id_unique UNIQUE (staff_id);
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_users_staff_id ON public.users(staff_id);
