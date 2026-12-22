"""Resolve reviewer-selected Python symbols without running the target code. No source contents are emitted."""
import argparse
import ast
from hashlib import sha256
import json
from pathlib import Path
import runpy

bp=runpy.run_path(str(Path(__file__).with_name('blueprint.py')))


def resolve(root,files):
    root=root.resolve(strict=True)
    if not root.is_dir() or not isinstance(files,dict) or not files:
        raise ValueError('Select a source directory and at least one Python file')
    result={}
    for path,names in files.items():
        if (not isinstance(path,str) or Path(path).is_absolute() or ':' in path or '\\' in path or
            any(p in ('','.','..') for p in path.split('/')) or not path.endswith('.py')):
            raise ValueError('Select a reviewed relative path')
        source=(root/path).resolve(strict=True)
        if not source.is_relative_to(root) or source.suffix!='.py' or not source.is_file():
            raise ValueError('Select a Python file inside the named source root')
        data=source.read_bytes()
        digest=sha256(data).hexdigest()
        tree=ast.parse(data)
        symbols={}
        def collect(item,prefix):
            for child in ast.iter_child_nodes(item):
                parts=prefix
                if isinstance(child,(ast.FunctionDef,ast.AsyncFunctionDef,ast.ClassDef)):
                    parts=prefix+[child.name]
                    symbols.setdefault('.'.join(parts),[]).append(child)
                collect(child,parts)
        collect(tree,[])
        if not isinstance(names,list) or not names or not all(isinstance(n,str) and n for n in names) or len(set(names))!=len(names):
            raise ValueError('Select distinct symbol names')
        for name in names:
            found=symbols.get(name,[])
            if len(found)!=1:raise ValueError('Missing or ambiguous symbol '+name)
            item=found[0]
            result[path+'#'+name]=dict(file=path,symbol=name,lines=[item.lineno,item.end_lineno],digest=digest)
    return result


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('root',type=Path)
    ap.add_argument('selection',type=Path,help='JSON mapping approved relative Python paths to named symbols')
    ap.add_argument('output',type=Path)
    args=ap.parse_args()
    try:
        result=resolve(args.root,bp['load'](args.selection))
        if args.output.suffix!='.json' or args.output.is_symlink():raise ValueError('Use a new JSON file')
        with args.output.open('x',encoding='utf8') as out:json.dump(result,out,ensure_ascii=False,indent=2)
        print(len(result),'symbol locations')
    except SyntaxError:ap.error('Invalid syntax in selected Python file')
    except (ValueError,TypeError,OSError,AttributeError,RecursionError) as e:ap.error(str(e))

if __name__=='__main__':main()
