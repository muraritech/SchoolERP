from database import engine
from sqlalchemy import text

with engine.connect() as conn:
    # Find and drop the unique constraint on user_id
    result = conn.execute(text("""
        SELECT name FROM sys.indexes 
        WHERE object_id = OBJECT_ID('students') 
        AND is_unique = 1
    """))
    constraints = [row[0] for row in result]
    print('Found constraints:', constraints)
    
    for constraint_name in constraints:
        if 'user_id' in constraint_name.lower() or constraint_name.startswith('UQ__students'):
            try:
                conn.execute(text(f'DROP INDEX [{constraint_name}] ON students'))
                print(f'Dropped index: {constraint_name}')
            except Exception as e:
                try:
                    conn.execute(text(f'ALTER TABLE students DROP CONSTRAINT [{constraint_name}]'))
                    print(f'Dropped constraint: {constraint_name}')
                except Exception as e2:
                    print(f'Could not drop {constraint_name}: {e2}')
    
    # Create a filtered unique index that ignores NULLs
    try:
        conn.execute(text('''
            CREATE UNIQUE INDEX UX_students_user_id 
            ON students(user_id) 
            WHERE user_id IS NOT NULL
        '''))
        print('Created filtered unique index')
    except Exception as e:
        print(f'Index may already exist: {e}')
    
    conn.commit()
    print('Done!')
