// Control-flow component descriptors (Show/For/Dynamic).
export function Show(props: any = {}): any {
  return {
    kind: "show",
    when: props.when,
    children: props.children,
    fallback: props.fallback !== undefined ? props.fallback : props.otherwise,
  };
}

export function For(props: any = {}): any {
  return {
    kind: "for",
    each: props.each,
    key: props.key,
    render: props.children !== undefined ? props.children : props.render,
  };
}

export function Dynamic(props: any = {}): any {
  return {
    kind: "dynamic",
    component: props.component,
    props: props.props !== undefined ? props.props : props,
  };
}

export function FragmentComponent(props: any = {}): any {
  return { kind: "fragment", children: props.children };
}
