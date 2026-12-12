from django.db import migrations


FORWARD_SQL = """
CREATE FUNCTION posts_refresh_search_vector() RETURNS trigger AS $$
BEGIN
    NEW.search_vector :=
        setweight(to_tsvector('english'::regconfig, coalesce(NEW.title, '')), 'A') ||
        setweight(to_tsvector('english'::regconfig, coalesce(NEW.plain_text, '')), 'B');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER posts_refresh_search_vector_before_write
BEFORE INSERT OR UPDATE OF title, plain_text ON posts_post
FOR EACH ROW EXECUTE FUNCTION posts_refresh_search_vector();
"""

REVERSE_SQL = """
DROP TRIGGER IF EXISTS posts_refresh_search_vector_before_write ON posts_post;
DROP FUNCTION IF EXISTS posts_refresh_search_vector();
"""


class Migration(migrations.Migration):
    dependencies = [("posts", "0002_post_post_search_vector_gin")]

    operations = [migrations.RunSQL(FORWARD_SQL, REVERSE_SQL)]
