"""Describe the actual envelope and synthetic header conventions on top of FastAPI's schema."""
def describe(app):
    factory=app.openapi
    def schema():
        if app.openapi_schema:return app.openapi_schema
        spec=factory()
        responses=spec['components']['schemas']
        responses['ErrorBody']={'type':'object','required':['code','message'],'properties':{'code':{'type':'string'},'message':{'type':'string'}}}
        def success(response_type):return {'content':{'application/json':{'schema':{'$ref':'#/components/schemas/'+response_type}}}}
        errors={'401':'没有有效会话','403':'缺少同意或权限','409':'预约、版本或步骤冲突','410':'会话过期','422':'示例输入不符合要求','503':'本机服务暂时不可用'}
        for route,methods in spec['paths'].items():
            for method,op in methods.items():
                for status,msg in errors.items():
                    op['responses'][status]={'description':msg,**success('ErrorBody')}
                if route.endswith('/agent/sessions'):
                    op['responses']['201']['headers']={'X-Session-Token':{'description':'仅保存在当前标签页，后续请求需携带。','schema':{'type':'string'}}}
                elif '/vault/'in route:
                    op.setdefault('parameters',[]).append({'name':'X-Fixture-Key','in':'header','required':True,'schema':{'type':'string'},'description':'仅用于固定合成数据的内部契约测试。'})
                elif '{id}'in route:
                    params=op.setdefault('parameters',[])
                    token=next((p for p in params if p['in']=='header' and p['name'].lower()=='x-session-token'),None)
                    if not token:
                        token={'name':'X-Session-Token','in':'header','schema':{'type':'string'}}
                        params.append(token)
                    token['required']=True;token['schema'].pop('default',None)
                    if method in ('post','delete','patch')and not(route.endswith('/rights/{id}')and method=='delete'):
                        params.extend([{'name':'X-Request-Id','in':'header','required':False,'schema':{'type':'string','format':'uuid'},'description':'最近一次操作的重复请求会返回当前进度。'},
                                       {'name':'If-Match','in':'header','required':False,'schema':{'type':'string'},'description':'上次界面加载的版本序号。'}])
        spec['info']['description']='任务 2 的本地演示。由会话、预约和授权接口桩支撑，不提供真实招聘或外网服务。路径中的 id 均指当前会话。'
        return spec
    app.openapi=schema

